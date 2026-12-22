using System;
using System.IO;
using System.Drawing;
using System.Reflection;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("暮川町 · 榉树下")]
[assembly: AssemblyProduct("Kurekawa Wallpaper")]
[assembly: AssemblyVersion("21.0.0.0")]
[assembly: AssemblyFileVersion("21.0.0.0")]

namespace Kurekawa
{
    static class Program
    {
        [STAThread]
        static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            bool first;
            using (var instance = new System.Threading.Mutex(true, @"Local\Kurekawa.Keyaki.v21", out first))
            {
                if (!first)
                {
                    MessageBox.Show("暮川町已运行。请双击任务栏右下角的落日图标返回窗口。", "榉树下");
                    return;
                }
                try
                {
                    CoreWebView2Environment.SetLoaderDllFolderPath(AppDomain.CurrentDomain.BaseDirectory);
                    using (var form = new Gallery()) Application.Run(form);
                }
                catch (Exception e) { Alert(e.Message); }
            }
        }

        internal static void Alert(string reason)
        {
            MessageBox.Show(reason + "\r\n\r\n请完整解压后运行，并检查 WebView2 和显卡驱动。" +
                "\r\n也可用浏览器直接打开 Kurekawa.html 观赏。", "暮川町 · 榉树下",
                MessageBoxButtons.OK, MessageBoxIcon.Information);
        }
    }

    sealed class Gallery : Form
    {
        const string Title = "暮川町   /   榉树下";
        readonly string page = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Kurekawa.html");
        readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 4096 };
        readonly DesktopHost shell = new DesktopHost();
        readonly WebView2 view = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(30,28,49) };
        readonly Panel header = new Panel { Dock = DockStyle.Top, BackColor = Color.FromArgb(32,29,52) };
        readonly ContextMenuStrip menu = new ContextMenuStrip();
        readonly Timer watch = new Timer { Interval = 1250 };
        readonly NotifyIcon tray;
        readonly Button desktopButton, trainButton;
        Rectangle normal;
        bool active, full, ready, closing, cleaned, locked, asleep, pausedBySystem, retry;
        DateTime expiry;
        Dictionary<string,object> state = new Dictionary<string,object>();
        object restore;

        [DllImport("user32.dll",EntryPoint="GetWindowLongW")] static extern uint StyleOf(IntPtr h,int index);
        [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int mode);
        [DllImport("user32.dll")] static extern bool ReleaseCapture();
        [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h, int msg, IntPtr a, IntPtr b);

        public Gallery()
        {
            Text = "暮川町 · 榉树下";
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            StartPosition = FormStartPosition.Manual;
            AutoScaleMode = AutoScaleMode.None;
            FormBorderStyle = FormBorderStyle.None;
            BackColor = header.BackColor;
            var screen = Screen.FromPoint(Cursor.Position);
            Bounds = ModelBounds(screen);
            int bar = Math.Max(44, SystemInformation.CaptionHeight + 18);
            header.Height = bar;
            Font = new Font("Microsoft YaHei UI", 10);
            Controls.Add(view);
            Controls.Add(header);
            var title = new Label { Dock = DockStyle.Fill, Text = "    " + Title,
                ForeColor = Color.FromArgb(255,221,173), TextAlign = ContentAlignment.MiddleLeft };
            header.Controls.Add(title);
            title.MouseDown += (s,e) => {
                if (e.Button != MouseButtons.Left || active || full) return;
                ReleaseCapture(); SendMessage(Handle, 0x00A1, new IntPtr(2), IntPtr.Zero);
            };
            AddButton("×", bar, Close);
            AddButton("—", bar, () => WindowState = FormWindowState.Minimized);
            AddButton("全屏", bar*2, ToggleFull);
            trainButton = AddButton("看列车", bar*2, Train);
            desktopButton = AddButton("设为动态壁纸", bar*3, () => SetWallpaper(Screen.FromControl(this)));
            trainButton.Enabled = desktopButton.Enabled = false;
            menu.Opening += (s,e) => { BuildMenu(); e.Cancel=false; };
            menu.Items.Add("暮川町");
            tray = new NotifyIcon { Icon = Icon, Text = "暮川町 · 榉树下   双击返回窗口", ContextMenuStrip = menu, Visible = true };
            tray.DoubleClick += (s,e) => Back();
            SystemEvents.PowerModeChanged += PowerChanged;
            SystemEvents.SessionSwitch += SessionChanged;
            SystemEvents.DisplaySettingsChanged += DisplaysChanged;
            Resize += (s,e) => SuspendIfNeeded();
            watch.Tick += (s,e) => {
                if (active && !shell.IsAttached) Back();
                if (!ready && DateTime.UtcNow > expiry && WindowState != FormWindowState.Minimized)
                    Fail("未收到场景首帧，请检查 WebGL 2 支持。");
                else if (ready) Send(new { type = "query" });
            };
            Shown += Start;
        }

        Rectangle ModelBounds(Screen screen)
        {
            var a = screen.WorkingArea;
            int w = Math.Min(1500, Math.Min(a.Width*9/10, (a.Height-64)*8/5));
            int h = w*9/16+48;
            return new Rectangle(a.Left+(a.Width-w)/2,a.Top+(a.Height-h)/2,w,h);
        }
        Button AddButton(string label, int width, Action action)
        {
            var button = new Button { Text = label, Dock = DockStyle.Right, Width = width,
                FlatStyle = FlatStyle.Flat, ForeColor = Color.White, Cursor = Cursors.Hand };
            button.FlatAppearance.BorderSize = 0;
            button.FlatAppearance.MouseOverBackColor = Color.FromArgb(87,66,87);
            button.Click += (s,e) => action();
            header.Controls.Add(button);
            button.BringToFront();
            return button;
        }
        bool Local(string uri)
        {
            Uri u;
            return Uri.TryCreate(uri,UriKind.Absolute,out u) && u.IsFile && !u.IsUnc &&
                string.Equals(u.LocalPath,page,StringComparison.OrdinalIgnoreCase);
        }
        async void Start(object sender, EventArgs args)
        {
            try
            {
                using (var sha=SHA256.Create())
                using (var stream=File.OpenRead(page))
                    if (BitConverter.ToString(sha.ComputeHash(stream)).Replace("-","").ToLowerInvariant()!=Bundle.PageHash)
                        throw new InvalidDataException("场景文件与本次发布不一致，请重新解压。");
                var cache = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                                         "Kurekawa","Keyaki21");
                var opt = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required");
                var env = await CoreWebView2Environment.CreateAsync(null, cache, opt);
                if (closing) return;
                await view.EnsureCoreWebView2Async(env);
                if (closing) return;
                var core=view.CoreWebView2;
                core.Settings.AreDefaultContextMenusEnabled=false;
                core.Settings.AreDevToolsEnabled=false;
                core.Settings.IsStatusBarEnabled=false;
                core.Settings.IsZoomControlEnabled=false;
                core.Settings.AreHostObjectsAllowed=false;
                core.Settings.AreBrowserAcceleratorKeysEnabled=false;
                core.NavigationStarting += (s,e) => { if (!Local(e.Uri)) e.Cancel=true; };
                core.NewWindowRequested += (s,e) => e.Handled=true;
                core.PermissionRequested += (s,e) => e.State=CoreWebView2PermissionState.Deny;
                core.WebMessageReceived += Message;
                core.ProcessFailed += (s,e) => {
                    var kind=e.ProcessFailedKind;
                    Later(() => {
                        if (kind==CoreWebView2ProcessFailedKind.BrowserProcessExited)
                            Fail("WebView2 进程已关闭，请重新打开。");
                        else if (kind==CoreWebView2ProcessFailedKind.RenderProcessExited)
                            Recover("页面进程已中断。");
                    });
                };
                using (var resource=Assembly.GetExecutingAssembly().GetManifestResourceStream("Bridge.js"))
                using (var text=new StreamReader(resource))
                    await core.AddScriptToExecuteOnDocumentCreatedAsync(text.ReadToEnd());
                if (closing) return;
                expiry=DateTime.UtcNow.AddSeconds(60);
                watch.Start();
                core.Navigate(new Uri(page).AbsoluteUri);
            }
            catch (Exception e) { if (!closing) Fail("无法启动场景。\r\n"+e.Message); }
        }
        void Fail(string message)
        {
            if (closing) return;
            watch.Stop();
            if (active) { Back(); if (closing) return; }
            closing=true;
            Program.Alert(message);
            Close();
        }
        void Later(Action task)
        {
            if (!closing && IsHandleCreated)
                try { BeginInvoke((Action)(() => { if (!closing) task(); })); }
                catch (InvalidOperationException) { }
        }
        bool Flag(string key, bool fallback=false)
        {
            object o;
            return state.TryGetValue(key,out o) && o is bool ? (bool)o : fallback;
        }
        void Send(object data)
        {
            if (!ready || closing) return;
            try { view.CoreWebView2.PostWebMessageAsJson(json.Serialize(data)); }
            catch (Exception) { Later(() => Recover("无法连接场景。")); }
        }
        void Apply(object patch) { Send(new { type="apply",patch }); }
        void Train() { Apply(new { time=84, playing=true }); if(!active) view.Focus(); }
        void Recover(string reason)
        {
            if (closing) return;
            if (!ready && retry) return;
            if (!ready || retry) { Fail(reason); return; }
            retry=true;
            ready=false;
            desktopButton.Enabled=trainButton.Enabled=false;
            object t;
            restore = new { playing=Flag("wanted",true), eco=Flag("eco",true), sound=Flag("sound"),
                            time=state.TryGetValue("time",out t)?Convert.ToDouble(t):72.0 };
            expiry=DateTime.UtcNow.AddSeconds(45);
            try { view.CoreWebView2.Reload(); } catch (Exception) { Fail(reason); }
        }
        void Message(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            if (closing || !Local(e.Source)) return;
            Dictionary<string,object> packet;
            try { packet=json.Deserialize<Dictionary<string,object>>(e.WebMessageAsJson); }
            catch (Exception) { return; }
            object cmd, val;
            if (packet==null || !packet.TryGetValue("type",out cmd)) return;
            string type = cmd as string;
            if (type=="error") { Later(()=>Recover("图形上下文丢失，重载未成功。")); return; }
            if (type=="state" || type=="ready")
            {
                if (!packet.TryGetValue("state",out val) || !(val is Dictionary<string,object>)) return;
                state=(Dictionary<string,object>)val;
                if (type=="ready")
                {
                    ready=true;
                    desktopButton.Enabled=trainButton.Enabled=true;
                    Apply(new { desktop=active, suspended=pausedBySystem });
                    if (restore!=null) { Apply(restore); restore=null; }
                    if (!active && ContainsFocus) view.Focus();
                }
            }
            else if (type=="desktop") Later(()=>{ if(active) Back(); else SetWallpaper(Screen.FromControl(this)); });
            else if (type=="fullscreen") Later(ToggleFull);
            else if (type=="escape" && full) Later(ToggleFull);
        }
        void SuspendIfNeeded()
        {
            bool pause=locked || asleep || WindowState==FormWindowState.Minimized;
            if (pause==pausedBySystem) return;
            pausedBySystem=pause;
            Apply(new { suspended=pause });
        }
        void PowerChanged(object sender,PowerModeChangedEventArgs e)
        {
            if (e.Mode!=PowerModes.StatusChange)
                Later(()=>{ asleep=e.Mode==PowerModes.Suspend; SuspendIfNeeded(); });
        }
        void SessionChanged(object sender,SessionSwitchEventArgs e)
        {
            if (e.Reason==SessionSwitchReason.SessionLock || e.Reason==SessionSwitchReason.SessionUnlock)
                Later(()=>{ locked=e.Reason==SessionSwitchReason.SessionLock; SuspendIfNeeded(); });
        }
        void DisplaysChanged(object sender,EventArgs e) { Later(()=>{ if(active||full) Back(); }); }
        void SetWallpaper(Screen screen)
        {
            if (!ready||closing) return;
            if (active || full || WindowState==FormWindowState.Minimized) Back();
            if (closing) return;
            normal=Bounds;
            header.Visible=false;
            string reason;
            if (!shell.Attach(Handle,screen.Bounds,out reason))
            {
                if (!RestoreBoundsAndShow()) return;
                MessageBox.Show(this,reason,Text);
                view.Focus();
                return;
            }
            active=true;
            view.Bounds=ClientRectangle;
            Apply(new {desktop=true});
            tray.ShowBalloonTip(3500,"榉树下","双击此图标回到窗口，右键可看列车、暂停或退出。",ToolTipIcon.Info);
        }
        bool RestoreBoundsAndShow()
        {
            // Explorer 刚重建时，解绑可能失败。不能把仍属桌面层的窗口直接显示到前台。
            if (!IsHandleCreated || (StyleOf(Handle,-16) & 0x40000000U)!=0)
            {
                active=false;
                Fail("桌面层已经改变，无法恢复窗口。请重新打开暮川町。");
                return false;
            }
            header.Visible=true;
            Bounds=Screen.FromRectangle(normal).WorkingArea.Contains(normal)
                ?normal:ModelBounds(Screen.PrimaryScreen);
            ShowWindow(Handle,5);
            PerformLayout();
            return true;
        }
        void Back()
        {
            if (active)
            {
                active=false;
                shell.Detach();
                if (!RestoreBoundsAndShow()) return;
                Apply(new {desktop=false});
            }
            if (full) { full=false; if (!RestoreBoundsAndShow()) return; }
            if (WindowState!=FormWindowState.Normal) WindowState=FormWindowState.Normal;
            Show();Activate();view.Focus();
        }
        void ToggleFull()
        {
            if (active) return;
            if (full) { Back();return; }
            normal=Bounds;
            header.Hide();
            Bounds=Screen.FromControl(this).Bounds;
            full=true;
            view.Focus();
        }
        void BuildMenu()
        {
            while (menu.Items.Count>0) menu.Items[0].Dispose();
            var back=menu.Items.Add(active?"返回观赏窗口":"显示观赏窗口",null,(s,e)=>Back());
            back.Enabled=true;
            if (ready)
            {
                var screens=new ToolStripMenuItem("设为动态壁纸");
                foreach (var screen in Screen.AllScreens)
                {
                    var choice=screen;
                    screens.DropDownItems.Add(choice.DeviceName+"   "+choice.Bounds.Width+" × "+choice.Bounds.Height,
                        null,(s,e)=>Later(()=>SetWallpaper(choice)));
                }
                menu.Items.Add(screens);
                menu.Items.Add(new ToolStripSeparator());
                menu.Items.Add("看列车",null,(s,e)=>Train());
                menu.Items.Add(Flag("wanted",true)?"暂停":"继续",null,(s,e)=>Apply(new {playing=!Flag("wanted",true)}));
                var audio=new ToolStripMenuItem("环境音") { Checked=Flag("sound") };
                audio.Click+=(s,e)=>Apply(new {sound=!Flag("sound")});
                menu.Items.Add(audio);
                var eco=new ToolStripMenuItem("低功耗") { Checked=Flag("eco",true) };
                eco.Click+=(s,e)=>Apply(new {eco=!Flag("eco",true)});
                menu.Items.Add(eco);
            }
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("退出暮川町",null,(s,e)=>Later(Close));
        }
        // Shell 销毁壁纸子窗时，WinForms 可能直接进入 Dispose。
        void Cleanup()
        {
            if (cleaned) return;
            cleaned=true;
            closing=true;active=false;
            watch.Stop();
            SystemEvents.PowerModeChanged-=PowerChanged;
            SystemEvents.SessionSwitch-=SessionChanged;
            SystemEvents.DisplaySettingsChanged-=DisplaysChanged;
            if (tray!=null) tray.Visible=false;
            shell.Dispose();
            tray?.Dispose();menu.Dispose();watch.Dispose();
        }
        protected override void Dispose(bool disposing)
        {
            if (disposing) Cleanup();
            base.Dispose(disposing);
        }
        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            base.OnFormClosing(e);
            if (!e.Cancel) Cleanup();
        }
    }
}
