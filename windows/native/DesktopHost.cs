// 此类只修改本进程壁纸窗，不写桌面设置，不移动或隐藏 Explorer 的窗口。
// 需要 Windows 10/11，清单启用 PerMonitorV2。所有调用均来自窗体所属 UI 线程。
using System;
using System.Drawing;
using System.Runtime.InteropServices;

namespace Kurekawa
{
    internal sealed class DesktopHost : IDisposable
    {
        const int Style = -16, ExStyle = -20, Owner = -8;
        const uint Child = 0x40000000, Popup = 0x80000000, Visible = 0x10000000;
        const uint Caption = 0x00C00000, Sizing = 0x00040000;
        const uint Layered = 0x80000, Transparent = 0x20, Tool = 0x80, NoActivate = 0x08000000;
        const uint AppWindow = 0x40000, NoRedirection = 0x200000;
        const uint Keep = 0x0001 | 0x0002 | 0x0004; // SWP_NOSIZE | NOMOVE | NOZORDER
        const uint Passive = 0x0010 | 0x0200; // SWP_NOACTIVATE | NOOWNERZORDER
        const uint FrameChanged = 0x0020, Show = 0x0040, Hide = 0x0080;
        static readonly IntPtr None = IntPtr.Zero;

        [StructLayout(LayoutKind.Sequential)]
        struct Box
        {
            internal int Left, Top, Right, Bottom;
            internal int Width { get { return Right - Left; } }
            internal int Height { get { return Bottom - Top; } }
        }

        // 旧桌面把背景放到图标宿主下方的顶层 WorkerW。
        // 新桌面在同一个 Progman 里按图标、壁纸窗、背景的次序合成。
        sealed class Shell
        {
            internal uint Pid;
            internal IntPtr Progman, Icons, Group, Worker;
            internal bool Raised;
            internal IntPtr Parent { get { return Raised ? Progman : Worker; } }

            internal bool Valid(IntPtr surface)
            {
                if (Pid == 0 || ProcessOf(GetShellWindow()) != Pid ||
                    ProcessOf(Progman) != Pid || ProcessOf(Worker) != Pid ||
                    ProcessOf(Group) != Pid || ProcessOf(Icons) != Pid ||
                    GetAncestor(Icons, 1) != Group ||
                    FindWindowEx(Group, None, "SHELLDLL_DefView", null) != Icons)
                    return false;
                if (surface != None && GetAncestor(surface, 1) != Parent) return false;
                if (Raised)
                    return Group == Progman && GetAncestor(Worker, 1) == Progman &&
                           FindWindowEx(Progman, None, "WorkerW", null) == Worker &&
                           (surface == None ? Above(Icons, Worker) :
                            Above(Icons, surface) && Above(surface, Worker));
                return FindWindowEx(None, Group, "WorkerW", null) == Worker &&
                       FindWindowEx(Worker, None, "SHELLDLL_DefView", null) == None;
            }

            // GetWindow 的结果可能在 Explorer 重建过程中变化，不做无限枚举。
            static bool Above(IntPtr top, IntPtr below)
            {
                for (int i = 0; i < 256 && top != None; ++i)
                {
                    top = GetWindow(top, 2); // GW_HWNDNEXT
                    if (top == below) return true;
                }
                return false;
            }

            internal static Shell Locate()
            {
                Shell s = new Shell();
                s.Pid = ProcessOf(GetShellWindow());
                s.Progman = FindWindow("Progman", null);
                if (s.Pid == 0 || ProcessOf(s.Progman) != s.Pid) return null;

                // Explorer 私有约定，仅请求拆分图标与背景，禁止无期限等待。
                IntPtr ignored;
                SendMessageTimeout(s.Progman, 0x052C, new IntPtr(13), new IntPtr(1),
                                   0x23, 1000, out ignored);
                s.Raised = (GetWindowLong(s.Progman, ExStyle) & NoRedirection) != 0;
                if (s.Raised)
                {
                    s.Group = s.Progman;
                    s.Icons = FindWindowEx(s.Group, None, "SHELLDLL_DefView", null);
                    s.Worker = FindWindowEx(s.Group, None, "WorkerW", null);
                }
                else
                {
                    EnumWindows(delegate(IntPtr candidate, IntPtr unused)
                    {
                        if (ProcessOf(candidate) != s.Pid) return true;
                        IntPtr view = FindWindowEx(candidate, None, "SHELLDLL_DefView", null);
                        if (view == None) return true;
                        IntPtr paper = FindWindowEx(None, candidate, "WorkerW", null);
                        if (ProcessOf(paper) != s.Pid) return true;
                        s.Group = candidate;
                        s.Icons = view;
                        s.Worker = paper;
                        return false;
                    }, None);
                }
                return s.Valid(None) ? s : null;
            }

            internal bool Map(Rectangle screen, out Box local)
            {
                local = new Box { Left = screen.Left, Top = screen.Top,
                                  Right = screen.Right, Bottom = screen.Bottom };
                // 桌面原点可在副屏右侧或下方。映射两角，兼容负坐标与 RTL。
                ClearError(0);
                if (MapWindowPoints(None, Parent, ref local, 2) == 0 &&
                    Marshal.GetLastWin32Error() != 0) return false;
                Box client;
                return GetClientRect(Parent, out client) &&
                       local.Width == screen.Width && local.Height == screen.Height &&
                       local.Left >= client.Left && local.Top >= client.Top &&
                       local.Right <= client.Right && local.Bottom <= client.Bottom;
            }
        }

        IntPtr window, oldOwner;
        uint oldStyle, oldExStyle;
        Box oldBounds;
        Shell desktop;
        Rectangle target;

        internal bool IsAttached
        {
            get
            {
                Box b;
                return desktop != null && Ours(window) && desktop.Valid(window) &&
                    (GetWindowLong(window, Style) & Child) != 0 &&
                    (GetWindowLong(window, ExStyle) & (Layered | Transparent)) == (Layered | Transparent) &&
                    GetWindowRect(window, out b) && b.Left == target.Left && b.Top == target.Top &&
                    b.Width == target.Width && b.Height == target.Height;
            }
        }

        internal bool Attach(IntPtr hwnd, Rectangle screenBounds, out string reason)
        {
            reason = null;
            if (window != None) Detach();
            if (!Ours(hwnd) || (GetWindowLong(hwnd, Style) & Child) != 0 ||
                !GetWindowRect(hwnd, out oldBounds))
            {
                reason = "请在创建壁纸窗口的线程上挂接独立窗口。";
                return false;
            }
            oldStyle = GetWindowLong(hwnd, Style) & ~Visible;
            oldExStyle = GetWindowLong(hwnd, ExStyle);
            oldOwner = GetWindow(hwnd, 4); // GW_OWNER
            window = hwnd;
            target = screenBounds;
            bool success = false;
            try
            {
                if (!Conceal(hwnd)) return Failed("隐藏壁纸窗口", out reason);
                desktop = Shell.Locate();
                if (desktop == null || !IsWindowVisible(desktop.Parent))
                {
                    reason = "没有找到可用的 Windows 桌面背景层。请稍后重试，或改用 Lively 版。";
                    return false;
                }
                Box local;
                if (screenBounds.Width <= 0 || screenBounds.Height <= 0 || !desktop.Map(target, out local))
                {
                    reason = "当前桌面层无法容纳所选显示器。请重新选择屏幕。";
                    return false;
                }

                // SetParent 不替调用者切换 WS_POPUP 和 WS_CHILD。
                uint childStyle = (oldStyle & ~(Popup | Caption | Sizing)) | Child;
                uint childEx = (oldExStyle & ~(AppWindow | NoRedirection)) |
                               Layered | Transparent | NoActivate | Tool;
                if (!Change(hwnd, Style, Bits(childStyle)) || !Change(hwnd, ExStyle, Bits(childEx)) ||
                    !SetLayeredWindowAttributes(hwnd, 0, 255, 2))
                    return Failed("设置鼠标穿透", out reason);

                ClearError(0);
                if (SetParent(hwnd, desktop.Parent) == None && Marshal.GetLastWin32Error() != 0)
                    return Failed("连接桌面", out reason);

                if (GetAncestor(hwnd, 1) != desktop.Parent || !desktop.Valid(None))
                {
                    reason = "桌面层已变化，请重新进入动态桌面。";
                    return false;
                }

                IntPtr after = desktop.Raised ? desktop.Icons : None;
                if (!SetWindowPos(hwnd, after, local.Left, local.Top, local.Width, local.Height,
                                  Passive | FrameChanged))
                    return Failed("定位壁纸", out reason);
                if (!IsAttached || !SetWindowPos(hwnd, None, 0, 0, 0, 0, Passive | Keep | Show) ||
                    !IsAttached || !IsWindowVisible(hwnd))
                {
                    reason = "未能确认壁纸在图标下方并覆盖所选屏幕，已取消挂接。";
                    return false;
                }
                success = true;
                return true;
            }
            finally
            {
                if (!success) Detach();
            }
        }

        internal void Detach()
        {
            IntPtr h = window;
            window = None;
            desktop = null;
            if (!Ours(h)) return;
            Conceal(h);
            if ((GetWindowLong(h, Style) & Child) != 0)
            {
                SetParent(h, None);
                IntPtr parent = GetAncestor(h, 1);
                if (!Ours(h) || (parent != None && parent != GetDesktopWindow())) return;
            }
            Change(h, Style, Bits(oldStyle));
            Change(h, ExStyle, Bits(oldExStyle));
            if (Ours(oldOwner) && GetWindow(h, 4) != oldOwner) Change(h, Owner, oldOwner);
            SetWindowPos(h, None, oldBounds.Left, oldBounds.Top, oldBounds.Width, oldBounds.Height,
                         Passive | FrameChanged | Hide | 0x0004);
        }

        public void Dispose() { Detach(); }

        static bool Failed(string step, out string reason)
        {
            int code = Marshal.GetLastWin32Error();
            reason = step + "失败，Windows 错误码 " + code + "。";
            return false;
        }
        static bool Conceal(IntPtr h)
        {
            return SetWindowPos(h, None, 0, 0, 0, 0, Passive | Keep | Hide);
        }
        static IntPtr Bits(uint mask) { return new IntPtr(unchecked((int)mask)); }
        static bool Change(IntPtr hwnd, int index, IntPtr value)
        {
            ClearError(0);
            if (IntPtr.Size == 8)
                return SetWindowLongPtr(hwnd, index, value) != None || Marshal.GetLastWin32Error() == 0;
            return SetWindowLong32(hwnd, index, value.ToInt32()) != 0 || Marshal.GetLastWin32Error() == 0;
        }
        static uint ProcessOf(IntPtr h)
        {
            uint pid;
            return h != None && GetWindowThreadProcessId(h, out pid) != 0 ? pid : 0;
        }
        static bool Ours(IntPtr h)
        {
            uint pid;
            return h != None && GetWindowThreadProcessId(h, out pid) == GetCurrentThreadId() &&
                   pid == GetCurrentProcessId();
        }

        delegate bool EnumCallback(IntPtr hwnd, IntPtr param);
        [DllImport("user32.dll")] static extern bool EnumWindows(EnumCallback callback, IntPtr param);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string type, string title);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string type, string title);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr SendMessageTimeout(IntPtr hwnd, uint message, IntPtr wParam, IntPtr lParam, uint flags, uint ms, out IntPtr result);
        [DllImport("user32.dll")] static extern IntPtr GetShellWindow();
        [DllImport("user32.dll")] static extern IntPtr GetDesktopWindow();
        [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
        [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr hwnd, uint flags);
        [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr hwnd, uint command);
        [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
        [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr hwnd, out Box rect);
        [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hwnd, out Box rect);
        [DllImport("user32.dll", SetLastError = true)] static extern int MapWindowPoints(IntPtr from, IntPtr to, ref Box points, uint count);
        [DllImport("user32.dll", SetLastError = true)] static extern bool SetWindowPos(IntPtr hwnd, IntPtr after, int x, int y, int width, int height, uint flags);
        [DllImport("user32.dll", SetLastError = true)] static extern IntPtr SetParent(IntPtr hwnd, IntPtr parent);
        [DllImport("user32.dll", SetLastError = true)] static extern bool SetLayeredWindowAttributes(IntPtr hwnd, uint color, byte alpha, uint flags);
        [DllImport("user32.dll", EntryPoint = "GetWindowLongW")] static extern uint GetWindowLong(IntPtr hwnd, int index);
        [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW", SetLastError = true)] static extern IntPtr SetWindowLongPtr(IntPtr hwnd, int index, IntPtr value);
        [DllImport("user32.dll", EntryPoint = "SetWindowLongW", SetLastError = true)] static extern int SetWindowLong32(IntPtr hwnd, int index, int value);
        [DllImport("kernel32.dll", EntryPoint = "SetLastError")] static extern void ClearError(uint error);
        [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
        [DllImport("kernel32.dll")] static extern uint GetCurrentProcessId();
    }
}
