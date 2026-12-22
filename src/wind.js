import {rate as cycleRate,master} from './edition.js';
// 河风朝街区吹，X、Z 为米，time 为连续环境秒数。CPU 和顶点着色器共用波速与相位表。
export const windDirection = Object.freeze({ x: -.96, z: .28 })
const speed = 4.15
// 振幅、角频率、沿岸相位差、初相。三层同时向下风传播，避免所有树同步摇摆。
const waves = [
  [.53, .84, .07, .47],
  [.31, 1.41, -.16, -2.13],
  [.16, 3.03, .32, 1.76]
]

if(master)for(const term of waves)term[1]=cycleRate(term[1])

export function windAt(x,z,time) {
  const downwind = windDirection.x*x + windDirection.z*z
  const across = windDirection.z*x - windDirection.x*z
  const t = time - downwind/speed
  let sum = 0
  for (const [gain,rate,phase,offset] of waves) {
    sum += gain * Math.sin(rate*t + phase*across + offset)
  }
  const f = Math.max(0, Math.min(1, (sum+.9)/1.8))
  return f*f*(3-2*f)
}

const terms = waves.map(([gain,rate,phase,offset]) =>
  `    ${gain} * sin(${rate}*t + (${phase})*across + (${offset}))`
)
export const windGLSL = `
  const vec2 windDir = vec2(${windDirection.x}, ${windDirection.z});
  const vec2 windSide = vec2(windDir.y, -windDir.x);
  float windAt(vec2 xz, float seconds) {
    float across = dot(windSide, xz);
    float t = seconds - dot(windDir, xz) / ${speed};
    float gust =
${terms.join(' +\n')};
    return smoothstep(-.9, .9, gust);
  }
`
