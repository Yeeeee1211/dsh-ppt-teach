# PPTX 导出开发说明

## 从何处导出

教师逐页通过后，在审核区点击 **导出 PPTX**。主会话的 `ppt-action` 收到 `export-pptx`，按请求中的课件编号和版本加载已审批的项目数据，读取引用到的 SVG，后台启动一次独立 Node 进程。下载定稿 HTML 保持独立。转换器不会读取教师电脑上的任意 HTML 路径。

导出不改变项目状态。任务完成前会重读课件、逐张审核结果和素材，检查内容摘要。定稿保存在项目的 `output/<课件标题>.html`。每次导出新建 `output/<课件标题>-r<版本>-<随机编号>.pptx`，静态版在随机编号前加 `静态-`。面板按会话查询进度，逐块读取最新的导出文件。重启宿主后历史文件仍保留。旧项目在 `decks/` 中的定稿和 PPTX 不会搬移。

桌面端 Electron 和内置 Node 即使版本号相同，也可能使用不同的 V8 序列化格式。课件快照、进度和结果摘要通过 JSON IPC 传递。转换进程的标准输出专供 PPTX 二进制数据，日志请写到标准错误。宿主等进程正常退出且数据接收完毕，核对字节数和 SHA-256 后才保存文件。

## 给 HTML 页增加互动

在 `ppt_deck_edit` 的 `slide` 中，与 `presentation` 或 `presentationFiles` 同级填写 `pptx`。只需要可编辑的静态画面时可以省略。下面是一页可直接用作 `slide` 参数的例子。

同一教学页拆成多张时，`parts` 中每一项分别填写 `pptx`。各张按放映顺序导出，PPTX 主讲页和隐藏分支合计仍以 100 张为上限。

```json
{
  "layout": "html",
  "title": "位权练习",
  "notes": "先让学生指出数字 1 对应的权值，再揭示答案。",
  "presentation": {
    "html": "<main><h1>1101 换成十进制是多少？</h1><button id='show'>查看答案</button><section hidden><p class='step'>8 + 4 + 1</p><p class='step' id='result'>13</p><button id='reset'>再试一次</button></section></main>",
    "css": "main{padding:90px;font:36px 'Microsoft YaHei';color:#152e4b}button{font:inherit;padding:12px 24px}#result{font-size:64px;color:#13715c}",
    "javascript": "const ask=document.querySelector('#show'), answer=document.querySelector('section'); ask.onclick=()=>{ask.hidden=true;answer.hidden=false}; document.querySelector('#reset').onclick=()=>{answer.hidden=true;ask.hidden=false}"
  },
  "pptx": {
    "states": [
      { "id": "ask" },
      { "id": "answer", "steps": [{ "click": "#show" }], "ready": { "selector": "#result", "text": "13" } }
    ],
    "links": [
      { "from": "ask", "target": "#show", "to": "answer" },
      { "from": "answer", "target": "#reset", "to": "ask" }
    ],
    "builds": [
      { "state": "answer", "items": ".step", "trigger": "auto", "intervalMs": 350 }
    ]
  }
}
```

| 字段 | 行为 |
| --- | --- |
| `states` | 首项是正常放映的题面，其余状态写成隐藏幻灯片。每一项从同一份原始页面重新挂载，按顺序点击 `steps` 中的按钮。首项不能含点击。省略整个列表时使用 `main`。 |
| `ready` | 等待选择器匹配可见元素，可同时指定精确的文字。动画延时、异步计算和脚本绘图结束后应设置一个明确的就绪标记。 |
| `links` | 用 `from` 和 `to` 连接同页的状态。每个 `target` 必须唯一匹配一个可见、可点击的元素。多个按钮可以跳到同一状态，复位按钮指向首项。分支页另有返回和继续按钮。 |
| `builds` | `items` 按 DOM 顺序匹配一个或多个可见文字块。每块内的多行同时出现。默认 `click` 表示放映时每次点击依次淡入，`auto` 表示自动依次淡入。间隔 100 到 3000 毫秒，默认 300 毫秒。只支持 `fade`。 |

每个状态都要能从首项经按钮到达。点击说明只支持 CSS 选择器，不接收脚本。首帧需要保密的答案请用 `hidden` 或 `display:none` 隐藏，避免用一张不透明色块盖住答案。页面应支持减少动态效果，隐藏分支右上角尽量留出 236 × 60 像素的导航区。若模型修改页面，请一起检查选择器和目标状态。

## 输出与边界

- 转换器以 1280 × 720、离线、减少动态、禁用下载和外部请求的浏览器上下文运行。单页脚本在仅允许脚本的沙箱 iframe 内运行。布局采集通过 Chromium 的独立执行环境访问 DOM。HTML 卡片的可见文字按行测量，去字后的画面成为背景。模板页复用原有换行和字号计算逻辑。
- 可编辑文字的字体取决于放映电脑。特殊变换、裁切、遮挡、SVG、Canvas 和公式等内容可能保留为图像。需要整块保留的区域可写 `data-pptx-image`。请在目标教室电脑上检查中文换行和字体。没有互动说明的页面取稳定画面，复杂脚本仍可能在采集时处于中间状态。
- 跳转使用透明形状与内部链接。分步淡入写入 PresentationML 主动画序列。隐藏页可在编辑模式看到，向学生分发前请检查答案和演讲者备注。不要把隐藏页当作保护答案的手段。对动态演算、声音、拖放或任意输入，请保留离线 HTML。
- 每页最多 20 个状态、160 个跳转、40 组动画定义和 32 KiB 的互动说明。每个状态最多 12 步点击、80 个动画目标。全套最多 100 张，背景 PNG 合计最多 80 MiB。每个状态最多等待 16 秒，任务总时限 5 分钟，同一宿主最多同时导出两份课件。
- 导出失败时，先核对报错中的页码和状态编号。若只需静态版，选择 **改为导出静态 PPTX**。这会跳过所有互动说明，只保留每张主讲页的采集画面、可编辑文字与备注。原文件和已批准的互动说明不变。

## 安装与测试

开发环境使用 Node.js 24。执行 `npm ci` 准备依赖，执行 `npm run pptx:browser` 安装匹配 Playwright 的 Chromium 无头浏览器。直接运行 `npm test` 包含真实浏览器、后台进程、React 审核面板与文件下载测试。React 依赖仅用于自动化测试，生产界面由 DSH 提供 React。

在 Windows 上验证跨运行时导出时，可用下面的 PowerShell 命令让 DSH 以 Node 模式运行测试，按实际安装目录替换路径。确认安装目录下有 `resources/runtime/primary-runtime/dependencies/node/bin/node.exe`，否则子进程会回退到宿主的运行时。

```powershell
$previous = $env:ELECTRON_RUN_AS_NODE
try {
  $env:ELECTRON_RUN_AS_NODE = '1'
  & 'D:\DS\DeepSeek Harness.exe' --test test/pptx-transport.test.js test/pptx.test.js | Out-String
  if ($LASTEXITCODE -ne 0) { throw 'PPTX 导出回归测试失败' }
} finally {
  $env:ELECTRON_RUN_AS_NODE = $previous
}
```

Windows x64 离线部署可将同版本 Playwright 的 `chrome-headless-shell-win64` 完整目录放到插件的 `runtime/`，连同生产依赖一起分发。加载优先使用随包浏览器或 Playwright 缓存，失败后尝试本机 Edge。老师不必在运行时额外安装 Python、Office 或联网。DSH 当前客户端已运行时，需要完全退出并重新打开才能重载插件。

生产入口只导入 Node 内置模块和插件自有模块。转换依赖在工作进程中延迟加载。依赖锁中固定 PptxGenJS 4.0.1，并为其间接依赖 image-size 使用 2.3.0。升级导出库后，重新验证 XML 图形编号、内部跳转、隐藏状态和主动画时序，再分别在 PowerPoint 和 WPS 中测试修改文字、另存和重开。
