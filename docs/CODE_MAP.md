# dsh-ppt 代码地图

本文覆盖 DSH 0.3 兼容修复、教学页拆分、子 Agent 选模与成品目录调整。插件包名为 `@local/dsh-ppt`，使用 ESM。下文用函数名定位，源码路径相对仓库根目录。

> **建议搭配 Playwright 浏览器 MCP 使用。** 在 DSH 中启用标识为 `playwright` 的服务，供主 Agent 和修复子 Agent 复查 HTML 课件的多步交互、动画和翻页。搜索子 Agent 不使用 MCP。离线单页验证和 PPTX 导出通过 `playwright-core` 启动本地浏览器，未配置 MCP 也能运行。

[使用与安装说明](../README.md) · [PPTX 字段与示例](PPTX.md) · [早期桌面验收记录](../NOTES.md)

## 1. 当前版本

- 适配 [DSH 0.3.0-rc.1](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.1)。PPT 预设已移除旧版的 `dsh-tool-office` 依赖。排查模式无法选择时，检查 `ctx.agentPresets.list()` 中 `dsh-ppt` 的 `broken` 字段。预设里的插件即使被工具权限过滤，也要能正常启动。

- `main` 已合入 PPTX 导出（`340d823`）、跨运行时传输修复（`77ff7ea`）、上下文优化与单页工具（`add56e6`）以及页面视觉规则（`231f481`）。
- 如果 DSH 通过目录链接加载插件，切换分支会改变下次加载的代码。源码更新后，通过 DSH「应用 → 退出」完全重启，用新 PPT 会话验证。
- 主流程为资料 → 访谈 → 简报确认 → SVG 审核 → 初版 → 逐页审核与修改 → HTML 定稿。定稿支持打印、另存 PDF 和单独导出 PPTX。`/create-skill` 和 `/extract-material` 各占一个独立回合。
- 定位问题可先看第 3 节的工具范围、第 5 节的审核条件、第 6 节的修复队列、第 8 节的客户端接口、第 9 节的导出流程或第 11 节的回归测试。

| 常见问题 | 从这里开始 |
| --- | --- |
| 主会话看不到浏览器工具 | `src/agent-context.js` 的 `keepTool`、`scopePptContext` |
| 子会话显示课件报错 | `client.js` 的 `usePptRoot` 和 `src/projection.js` 的 `pptProjection` |
| 退回 SVG 后还弹出原生问题卡 | `src/tools.js` 的 `guardQuestions`、`src/asset-review.js` 的 `inAssetReview` |
| 左侧缩略图为空 | `client.js` 的 `SlideTile`、`thumbnailUrl`，再查 `src/html-slide.js` 的 `slideThumbnailSource` |
| 单页排队、未交回或读到旧稿 | `src/page-fixes.js` 的 `dispatch`、`src/research.js` 的 `settle`、`src/project.js` 的 `forAgent` 与 `settlePageFix` |
| PPTX 只有静态画面或进程提前退出 | 先查 `src/pptx/plan.js` 的 `exportSummary` 或 `src/pptx/jobs.js` 的 `runConverter` |

## 2. 目录与宿主入口

```
index.js                 Host 入口，Config / inject / apply（命令、事件、view 端点、系统提示）
client.js                Client 全部（locale、画板、各面板、Panel、搜索开关、注册）
cordis.patch.yml         DSH 配置补丁，安装插件并定义「PPT 模式」预设（工具集，含 subagent / wait_agent / web_*）
package.json             exports / files / dsh.client
locale/{zh,en}.json      插件名称，只有 3 个键
skills/<id>/SKILL.md     内置设计技能（主技能 html-slide-design + 5 个子技能 + information-technology）
src/project.js           课件项目状态机、审批、版本、单页暂存与合并
src/output.js            成品标题文件名与旧版定稿路径兼容
src/research.js          子 Agent 角色识别、运行记录、派发准入、安全下载、搜索报告、生命周期/团队看板
src/tools.js             Agent 工具注册、按角色的可见性、提问守卫、子 Agent 派发守卫
src/prompt.js            各阶段与角色提示词、已启用技能正文、推理强度选择
src/agent-context.js     PPT 角色的宿主工具、MCP 和技能上下文筛选
src/asset-review.js      SVG 退回、图下提问、教师回答和通知
src/page-fixes.js        单页修复排队、预留名额、绑定和恢复
src/page-tools.js        读取单页上下文、精确替换 HTML / CSS / JavaScript
src/page-verify.js       运行本地单页验证、点击与截图
src/pptx/                互动说明、采集、转换、进程通信与下载，详见第 9 节
src/projection.js        会话投影（资料、用户文字、Team 选择、刷新信号）
src/workspace.js         项目目录定位与命名、@ 文件引用解析
src/store.js             安全文件存取 + 通用校验函数
src/deck.js              课件模型、模板渲染（SVG）、定稿 HTML 外壳与播放脚本
src/html-slide.js        代码页（html/css/js）校验与单页文档渲染
src/svg.js               SVG 净化（白名单）、xml() 转义
src/sketch.js            画板草图校验、SVG 渲染、摘要
src/skills.js            内置技能目录 + 共享技能库（design-skills/）
src/skill-source.js      GitHub 技能来源，URL 校验、抓取、skills.sh 搜索
src/skill-search.js      /create-skill 的一轮状态机与确认卡
src/material-extraction.js  /extract-material 的一轮状态机、附件读取、片段切取
src/material-library.js  素材库持久化（草稿、入库、启停、删除、清理、授权决定）
src/material-tools.js    素材相关 Agent 工具（提取侧 3 个，复用侧 3 个）
docs/                    插件详情、预览图和 PPTX.md
test/                    Node 测试，含浏览器、React 和跨进程回归
```

`index.js` 的 `Config` 校验配置，`inject` 声明宿主依赖。`apply` 初始化投影、项目、导出任务、技能查找、素材库、单页队列和研究服务，再注册工具、守卫、上下文过滤与只读视图。`rootFor` 定位根会话，`isPptRoot` 校验来源和 `dsh-ppt` 预设。

| 事件或入口 | 行为 |
| --- | --- |
| `agent/created`、`agent-preset/selected` | `activate` 为 PPT 根会话注册命令。首次启用且教师尚未选择 Team 时默认开启，随后 `research.reconcile` 恢复运行记录和队列。切出 PPT 时释放命令和旁路请求。 |
| `agent/inbox/claimed`、`agent/inbox/discarded` | 认领或释放单页修复、技能查找、素材提取请求。首条普通资料消息的课题用于项目命名。 |
| `session/event` | `turn/end` 清理本轮请求。`user/message` 的 `source.kind` 为 `subagent-settled` 时由 `research.notified` 兜底。 |
| `subagent/start`、`subagent/end` | `research.started` 绑定子任务，`research.ended` 结算。子 Agent 角色名可能晚于 `agent/created` 出现，启动时需重算权限。 |
| `systemPrompt.section` | `dsh-ppt:teacher-workflow` 顺序为 9200。每步读取根项目，按主流程、命名子任务或独立命令选择提示词。 |
| `agent/disposed` 与插件卸载 | 清理会话引用、命令、工具限制、定时器和运行中的导出任务。 |

`src/projection.js` 的 `pptProjection` 当前 `stateVersion` 为 5。`init` 从会话头的 `agentPreset` 和 `origin` 识别初始模式和子会话，后续按 `agent-preset/selected` 更新。旧缓存按会话日志重新计算。根会话保留最近 40 项资料、32 条用户文字和 Team 选择，跳过技能查找、素材提取、修复及 SVG 通知。子会话不累积教学资料。客户端投影只含 `revision` 与 `subagent`。工具结果、命令完成、回合结束和子任务通知均可触发刷新。

## 3. 上下文与工具范围

### 角色筛选

1. `src/agent-context.js` 的 `scopePptContext` 在 0.3 合并 `tools.getAll()` 的全局目录与 `tools.getAll(agent)` 的会话工具，在 0.2 调用 `tools.definitions(agent)`。通过 `tools.restrict({ deny })` 排除无关项，跳过宿主保留的 `run_code` 和 `structured_output`。`tools/change` 处理后注册的工具。预设切换、子任务启动和消息认领都会重新检查作用域。
2. `src/tools.js` 的 `registerTools` 在 0.3 通过 `tools.include` 提供动态工具表，`get` 与 `getAll` 按当前会话、角色和任务筛选。0.2 沿用 `register(tool, { when })`。两条路径都在执行前再次校验。`roleTools` 管理命名角色，`searchTools` 在此文件中指技能查找轮，`researchOnly` 专供联网搜索。`structured_output` 是宿主的响应通道。
3. `system-prompt/assemble` 移除隐藏工具的帮助、MCP 资源目录和无关服务说明。`agent/pre-step` 过滤本步新增的 `skill-catalog`、`skill-invocation`。宿主策略、身份、运行环境、教师消息和旧历史保留。普通会话不受影响。

| 角色 | 宿主工具 | PPT 权限与提示词 |
| --- | --- | --- |
| 主 Agent | 文件读写、图片、检索、命令行、提问、派发与控制、联网、Playwright MCP | `pptPrompt` 组合 `teacherBase`、`authoring`、`craft`、`pageTools`、当前阶段、教师规则和派发说明。负责制作与发布。 |
| `ppt-fix-page-<后缀>` | `read_image`、Playwright MCP | `pageRole` 只处理分配页和本任务拆出的续页，任务成功后宿主自动交回。 |
| `ppt-fix-N` | `read_image`、Playwright MCP | `fixRole` 按本轮批准范围修改，主 Agent 统一交回。 |
| `ppt-research`、`ppt-research-N` | `web_search`、`web_fetch` | 仅 `ppt_workflow_status`、`ppt_research_fetch`、`ppt_research_report`。`researchRole` 不加载设计技能或项目教师规则。 |

`src/prompt.js` 的 `designSkills` 仅给常规制稿的主 Agent 和两类修复子 Agent 注入本课件启用的顶层技能正文。专项子技能按需读取。外部技能作为参考数据，某个导入条目丢失时提示检查该项。独立技能查找和素材提取轮使用各自提示。未匹配 PPT 角色名的子会话走通用分支，排查权限时先检查 `roleOf`。

### 页面视觉规则

`src/prompt.js` 的 `craft` 由主 Agent、单页修复和批量修改共用。每张聚焦一个教学问题，保留必要的代码、表格和题干上下文，讲解细节放备注，内容过密时主动拆页。按内容主次分层，必要时叠放。同页所有状态共用最多两档字号，四角同一时刻最多一角有文字。教师明确指定的例外只适用于指定范围，`delegatePage` 要求派发时传递例外。模板难以满足时选自由布局或 HTML。这些要求由提示词引导选版和自查，验证器不强制拦截。

### 浏览器与推理强度

- **浏览器 MCP** 由 DSH 提供。`keepTool` 匹配 `mcp__playwright__` 前缀，服务说明匹配 `mcp:playwright`。工具缺失时先查服务标识、启用状态和会话角色。
- **离线验证与导出** 共用 `src/pptx/capture.js` 的 `launchBrowser` 和 `mountSandbox`。有随包浏览器时用 `runtime/chrome-headless-shell-win64/chrome-headless-shell.exe`，否则用 Playwright 缓存。启动失败时 Windows 再尝试 Edge。`npm run pptx:browser` 只安装本地 Chromium，不会注册 MCP 服务。
- **推理档位** 由主 Agent 根据任务难度直接选取。`cordis.patch.yml` 开启 `modelSelection` 和 `modelDiscovery`。`effort` 提示先用 `list_subagent_models` 核对可用模型和档位。Flash-high 用于搜索和小改，Flash-max 用于布局、拆页和常规互动。复杂重构或多状态联动用 Pro-high，特别复杂或反复验证失败的难题才用 Pro-max。主会话保留 DSH 设置。
- **读图能力** 有图的修改任务由 `ppt_workflow_status.imageModels` 提供可用选项。`src/tools.js` 的 `childRoutes` 读取宿主授权清单，未开启选模时使用父会话当前模型。`imageModels` 只返回 `resolveModelInfo` 明确支持图片输入的选项。`tools/pre-execute` 在启动前再次核对实际选择，`ppt_sketch_read` 读取图片时复核子会话模型。
- **派发校验** 由 `guardSubagents` 和 `admitSubagent` 完成。命名角色只允许主 Agent 用 `subagent` 派发，禁用 `subagent_fork`。指定 `reasoning_effort` 时必须同时给出 `provider` 和 `model`。具体选哪一档由模型判断。

## 4. Agent 工具与独立命令

`src/tools.js` 注册工具，`src/material-tools.js` 补充素材库工具。`bounded` 默认按序列化后的 8 KiB 限制结果，`ppt_page_context` 为 24 KiB。出现 `truncated` 时优先用相应工具的分页参数。

| 工具 | 可见角色或阶段 |
| --- | --- |
| `ppt_workflow_status` | 常规主会话、技能查找、搜索和修复。单页子任务仅返回本页状态。 |
| `ppt_skills_list`、`ppt_skill_read` | 常规主会话、技能查找与修复。`includeAvailable: true` 可列出未启用项，读取正文仍检查开关。 |
| `ppt_skill_find`、`ppt_skill_source`、`ppt_skill_propose` | 主会话 `/create-skill` 轮。 |
| `ppt_reference_add`、`ppt_brief_submit`、`ppt_rules_set`、`ppt_assets_propose`、`ppt_asset_question`、`ppt_board_request`、`ppt_deck_create`、`ppt_deck_render` | 常规制稿，由主 Agent 推进。`ppt_asset_question` 仅供根会话。 |
| `ppt_asset_get`、`ppt_sketch_read`、`ppt_deck_edit`、`ppt_deck_get` | 常规主会话与修复。读批注前检查模型视觉能力。 |
| `ppt_page_context`、`ppt_page_patch`、`ppt_page_verify` | 常规主会话与修复。按任务范围读写，第 6 节详述。 |
| `ppt_research_fetch`、`ppt_research_report` | 仅联网搜索子 Agent。 |
| `ppt_material_sources`、`ppt_material_source_read`、`ppt_material_draft` | 仅主会话 `/extract-material` 的 `extracting` 阶段。 |
| `ppt_material_list`、`ppt_material_read`、`ppt_material_recommend` | 常规主会话及修复可列出和读取，只有主会话可发起推荐确认。 |

### 设计技能和素材库

- `/create-skill` 进入 `src/skill-search.js` 的 `queue`、`claim`、`readSource`、`propose`。`src/skill-source.js` 从 Skills 目录发现候选，再核验 GitHub 来源，限制 96 KiB、15 秒、禁重定向。`confirmation` 展示待保存内容，教师确认后装入共享库并为当前课件启用。
- `src/skills.js` 的 `mainSkill` 默认开启，包含 5 个按需读取的 `subskills`。`information-technology` 与外部导入技能默认关闭。`skillEnabled` 和 `skillOwner` 决定是否可读。内置技能和导入正文各限 6000 字节。
- `/extract-material` 使用 `src/material-extraction.js` 静态读取本次附件或 @ 文件。必须恰好一份 HTML，含依赖最多 10 个文件、合计 24 MiB。`bounds` 定位原文，单段最多 64 KiB，合计 256 KiB。`writeDraft` 存为草稿，教师预览后入库或放弃。
- `src/material-library.js` 的 `action` 处理入库、启停、放弃和删除。`prune` 清理超过 30 天的未处理草稿。入库后还须当前课件确认推荐，`getReference` 检查启用状态和会话授权，`ppt_material_read` 再按需读取提示、索引、片段或依赖。

## 5. 课件状态与审核

`src/project.js` 的 `createProjects` 管理项目。`load` 通过 `createProjectLocator` 定位目录，读 `project.json`、`Agent.md` 和当前课件，重新校验已保存页面。`initialize: false` 不创建规则文件。`save` 增加项目修订号，`writeDeck` 保存课件 JSON。项目、整套课件和单页各有版本号，不能混用。

| `phase` 返回值 | 判定与下一步 |
| --- | --- |
| `materials` | `materialsReady` 为假。附件和 @ 文件来自投影，粘贴资料由 `recordReference` 核对摘录，教师点击「资料已齐」。 |
| `interview`、`brief` | `submitBrief` 后状态为 `pending`。教师退回后回到访谈，确认后把全局规则写入 `Agent.md`。 |
| `assets` | 尚无课件，且尚未提交任何 SVG 或仍有待审、退回图。`proposeAssets` 每次 1–8 张，`newDeck` 在首批素材处理完后创建课件。 |
| `draft` | 尚无发布版本。`editDeck` 制稿，`renderDraft` 生成 HTML，非空稿进入审核。 |
| `review` | 可逐页审批。单页任务在此阶段后台进行，`pageFixes` 独立于批量 `round`。 |
| `revision` | 存在 `round`。`beginRound` 清除范围内的通过记录，主 Agent 调用 `ppt_deck_render` 交回整轮。 |
| `rules` | 有待确认的 `ruleChange` 且无活动轮次。`setRules` 更新项目规则，教师确认范围后再改已有页面，允许选择空范围。 |
| `final` | 当前版本已定稿，可下载 HTML 或另行导出 PPTX，后续仍可发起修改。 |

`draftState` 对应 `project.json` 的 `version: 1`。`normalizeSubagentState` 为旧项目补齐 `research`、`fixRuns`、`fixCount`、`pageFixes`。`pageDrafts` 维持单页交回后未提交批注与页面的关联。`metadata` 向面板提供审核状态，`status` 向 Agent 返回工作流进度。

`allApproved` 要求课件非空，`publishedRevision` 等于课件版本，每页 `approvals[slide.id]` 等于页版本，且无批量修改、规则待确认和单页队列。`finalizeIfReady` 写定稿 HTML。`pptxSource` 还要核对 `finalRevision` 和请求的课件编号、版本。

### 教学页与实际张数

- `counts` 按 `splitGroup` 合并同一教学页，未拆页面各计一页。`slideCount` 对应简报页数，`physicalSlideCount` 对应实际张数。`maxDeckSlides` 限制教学页，实际张数上限沿用 `MAX_PRESENTATION_PAGES` 的 100 张。审核、放映、打印和导出都按实际张数进行。
- `ppt_deck_edit` 新增教学页时，`add_slide` 可用 `parts` 代替 `slide`。拆分现有页使用 `split_slide`，传 `deckId`、`slideId`、`expectedPageRevision` 与 `parts`。每项为完整页面，省略 `id`。第一张沿用原编号，续页各有新编号。批量修改的续页加入 `round.pages`。
- `makeParts` 校验所有页面后再替换。结果的 `parts` 给出每张的 `slideId` 和 `pageRevision`，逐张用 `ppt_page_verify` 验证。`ppt_deck_get` 的目录超长时用 `nextSlideOffset` 续传 `slideOffset`，受任务范围限制。

### SVG 退回与画板

- `src/asset-review.js` 的 `inAssetReview` 检查 `pending` 或 `revise`。常规素材审核期间，`guardQuestions` 拦下原生 `ask_user_question` 和 `ppt_material_recommend`，避免提问卡接管输入区。资料阶段也限制原生提问。技能查找和素材提取有独立轮次。
- 退回图有歧义时，`ppt_asset_question` 经 `requestAssetQuestion`、`askAboutAsset` 将一个问题和至多 4 个选项留在原图下。`AssetFeedback` 允许选择和补充文字。`reviewAsset` 校验 `questionId`，`notifyAssetReview` 用 `followup` 通知主会话。待回答的图暂不能替换，其他图可继续审核。
- `ppt_assets_propose` 用 `replaces` 指向原图，替换图重新待审。`src/svg.js` 的 `sanitizeSvg` 在提交和读取时校验。`src/sketch.js` 的 `validateSketch`、`sketchSvg`、`sketchSummary` 处理草图。`commitSketch` 保存 PNG、SVG、JSON，并用回执识别重复提交。

## 6. 单页修复与批量修改

### 修复当前页面

1. `client.js` 的 `Review.submit('page')` 只取本页备注、批注和草图。纯文字直接放入 `note`，图形通过 `ppt-sketch-commit` 取得 `sketchIds`。跨页备注与其他页草稿留在本地。
2. `teacherAction` 处理 `submit-review`，校验 `pageId`、`pageRevision` 和草图归属。`enqueuePageFix` 清除该页审批和定稿标记。同页处于 `queued` 或 `requested` 时合并，运行中追加的意见单独排在该页之后。单个任务合并后最多 2000 字、16 张批注图。
3. `src/page-fixes.js` 的 `createPageFixQueue.dispatch` 以运行中的 `fixRuns` 加 `requested` 数计入 `PAGE_FIX_LIMIT = 3`。先预留名额和 `ppt-fix-page-<后缀>` 名称，再用 `steer` 或 `followup` 通知主 Agent。满额时任务留在本地队列，搜索不占该额度。
4. 主 Agent 从 `ppt_workflow_status.pageFixes` 取待派名称，按 `delegatePage` 分派，无需等待或手动发布。`research.started` 调用 `bindPageFix` 绑定 `childId`，状态变为 `running`。子任务读取合并后的最新意见。
5. `forAgent` 把任务私有的 `stagedSlides` 覆盖到当前课件。`pageParts` 初始只有原页，`editDeck` 允许 `update_slide` 与 `split_slide`，只可读写原页和该任务的续页。版本必须一致，批注图必须已读。暂存结果在内存中，对其他任务和面板不可见。
6. `research.settle` 在子任务成功且有暂存修改时调用 `settlePageFix`，重查原页版本，按原页编号把整组画面一次合入最新课件，更新审阅 HTML 和 `publishedRevision`，交回待复审并为后续任务补位。其余页的通过状态保留。
7. 未派出、意外结束、无暂存结果或合入失败时，任务可进入 `failed`。教师可重试或撤回。重启时 `reconcileRuns` 与 `pageFixes.reconcile` 检查失联的任务。队列仍有任务时，批量提交和全局规则变更需等待。

### 读、改、验

`src/project.js` 的 `toolSlide` 统一处理范围和页版本。单页子 Agent 读取原页时可省略 `slideId`，读写续页时指定续页编号，批量子 Agent 仅能处理 `round.pages`，主会话可读取本课件页面。审核稿写入另受 `editDeck` 限制。

| 工具 | 关键参数和结果 |
| --- | --- |
| `ppt_page_context` | `src/page-tools.js` 的 `pageContext` 返回 `pageRevision`、`staged`、`review.note`、`review.sketches` 与页面内容。超过 24 KiB 时按 `parts` 选 `part`，把 `nextOffset` 传给下一次 `offset`。按 Unicode 码点续读。 |
| `ppt_page_patch` | `patchPage` → `patchSlide` → `editDeck`。必填 `expectedPageRevision`，`changes` 包含 1–32 项 `{part, old, new}`。只支持 `html`、`css`、`javascript`。按顺序做唯一字面匹配，某一项失败则整批不写入。保留讲课备注和 PPTX 说明。 |
| `ppt_page_verify` | `src/page-verify.js` 的 `verifyPage` 用最新页渲染 1280×720 离线画面。默认检查 `overflow`、`overlap`、`console_error`，捕获页面异常和控制台错误。可选传写回的 `expectedPageRevision`。结果含 `issues`、`truncated` 和 `screenshots`。 |

例如，单页子任务修复重放按钮时可按下列顺序调用。版本号需取实际工具返回值。若 `review.sketches` 非空，在写入前逐张用 `ppt_sketch_read` 查看原图。`recordImageRead` 将成功读取的编号记入任务或本轮的 `seen`。

```text
ppt_page_context({})
ppt_page_patch({"expectedPageRevision":2,"changes":[{"part":"javascript","old":"btn.onclick = replay()","new":"btn.onclick = replay"}]})
ppt_page_verify({"expectedPageRevision":3,"interaction":{"click":"#replay","waitBeforeMs":800,"captureMs":[0,300,900]}})
```

`inspect` 等待字体和首帧，允许点击一个唯一、可见且中心可点击的元素。`waitBeforeMs` 为 0–3000 毫秒。`captureMs` 从点击或就绪起算，严格递增，最多 5 个时间点、最长 5000 毫秒。省略时约 350 毫秒后检查，不保存截图。截图返回本地 PNG 路径，可用 `read_image` 复核。`inspectText` 用文字行边界和命中元素判断，刻意层叠可能误报，Canvas 内部文字需看截图。提示词要求修复后验证，检查报告不会自动阻止发布。

### 批量修改

- `Review.submit()` 未填跨页备注时取有本页意见的页面，填写后覆盖整套课件。旧 `scope: unapproved` 仍由后端兼容。`beginRound` 记录 `pages`、`sketches`、`note`、`seen` 等字段。
- `delegateFix` 允许主 Agent 直接完成一页纯文字或样式小改。其他情况按 `nextFixName` 派一个修改子 Agent，`wait_agent` 等结果，有疑问时通过 `send_message` 转达教师答复。单页按钮始终走上面的队列。
- 模板页、整页换版、PPTX 说明变更和结构调整走 `ppt_deck_edit`。审阅轮中更新、移动、删除既有页须在本轮范围内，并携带 `expectedPageRevision`。新增页自动加入本轮，删除页移出本轮。`renderDraft` 在读完本轮草图后统一发布。旧 `unapproved` 轮次还要通过 `checkedPageIds` 标记检查过且未改动的页面。
- 批量修改直接写课件 JSON。单页任务的暂存机制只适用于分配的原页和本任务拆出的续页。`source/` 中的初版文件不会随局部替换自动更新。单页任务结算前，用 MCP 打开磁盘上的 HTML 仍会看到旧版，验证暂存页应调用 `ppt_page_verify`。

## 7. 联网搜索与子任务生命周期

`src/research.js` 的 `roleOf` 识别子会话路径末段的 `ppt-research*` 和 `ppt-fix-*` 名称。`createResearch` 连接宿主事件、项目与 Team 看板。`startRun`、`finishRun`、`reconcileRuns` 管理 `running`、`done`、`failed`、`stopped`、`interrupted`。`openTask` 创建并尝试分派共享任务，`closeTask` 在结束时收尾。`ended` 和 `notified` 共享幂等结算路径。

- `researchSection` 在资料确认后提示主 Agent 使用 `research.nextName`，边访谈边检索。开关按会话保存，默认开启。`admitSubagent` 检查开关、阶段和是否已有搜索运行。
- `remainingMs` 从启动起按 8 分钟预算计算，供提交简报前等待。`scheduleStop` 在 10 分钟时请求中断。恢复检查对搜索和批量修改分别使用 15、60 分钟过期阈值，单页任务另查子会话存活情况。
- `downloadPublic` 仅接受公开 HTTP(S) 默认端口，不带凭据。每次跳转复核 DNS 与 `isPublicAddress`，用 `requestPinned` 连接已校验地址，最多 5 次跳转。`sniffType` 识别 PNG、JPEG、WebP、GIF、PDF 和 HTML。声明大小与实际流量都受限制。
- `fetchFile` 对并发下载预留额度，每次最多 15 个文件、共 50 MiB、单个 10 MiB。配置代理环境变量时返回 `RESEARCH_PROXY` 并标记 `noDownload`，保留链接与文字。测试可以注入 `request`、`resolve`、`allowAddress`、`env` 或 `download`。
- `buildReport` 校验 1–12 个案例、至多 10 条要点和本次实际保存的 `localFiles`。`writeReport` 写 `report.md` 和 `report.json`。正常结束却未交报告会记为失败，`researchView` 展示最近 3 次记录。

## 8. 前后端接口与面板

### 主会话命令

`index.js` 的 `activate` 只给 PPT 根会话注册 4 个命令。`guard` 校验调用者，命令使用 `recordInput: false`。

| 命令 | 处理 |
| --- | --- |
| `/create-skill`、`/extract-material` | `skillSearch.queue` 和 `extraction.queue`，后者可带附件。 |
| `ppt-action` | 面板动作，JSON 上限 64 KiB。`export-pptx` 走 `pptx.start`，`material-library-*` 走 `library.action`，其余走 `project.teacherAction`。 |
| `ppt-sketch-commit` | `project.commitSketch`，要求一张 PNG 附件及限额内的画板数据。 |

| `ppt-action` 的 `action` | 参数与分支 |
| --- | --- |
| `skill-setting`、`research-setting` | 技能传 `id` 和 `enabled`，搜索只传 `enabled`。 |
| `materials-ready`、`brief-review` | 前者须有教学资料，后者传 `id`、`decision`（`approve` 或 `revise`）、可选 `note`。 |
| `asset-review` | `id`、`decision`（`approve`、`revise`、`discard` 或 `answer`）。回答传 `questionId` 及 `option` 或 `note`。 |
| `submit-review` | 单页传 `scope: "page"`、`pageId`、`pageRevision`。批量传 `deckRevision`。两者都可带 `sketchIds`、`note`。 |
| `retry-page-fix`、`discard-page-fix` | 传失败任务的 `id`，处理后尝试调度下一项。 |
| `rule-scope`、`approve-pages` | 范围确认传 `id` 和页面编号数组 `pages`。审批传 `pages: [{id, revision}]`。 |
| `material-library-setting`、`material-library-add`、`material-library-discard`、`material-library-delete` | 传 `id`，切换另带 `enabled`。 |
| `export-pptx` | `deckId`、`revision`、可选 `staticOnly`。 |

### 只读视图

`client.js` 的 `readView(sessionId, payload)` 经 DSH 连接访问 `POST /api/dsh-ppt/view`。请求体上限 8192 字节，宿主校验会话为 PPT 根会话。`index.js` 按 `kind` 分派，普通视图走 `project.readView`。

| kind | 处理 | 返回 |
| --- | --- | --- |
| snapshot | `project.readView` + `materialDraft` | stage, revision, materials, brief, skills, assets, boardRequest, research, deck, reviewRound, ruleChange, final, rulesPath, limits |
| skill `{id}` | project | `{content}` |
| asset `{id}` | project | `{svg}` |
| research | project | `{enabled, runs[最近 3 次]}` |
| research-report `{id}` | `research.readReport` | `{id, markdown, path}`（≤ 64 KiB） |
| thumbnail `{id,revision}` | project | `{html,css,scripted}` 或 `{svg}`，不回传独立 JS 源码 |
| slide `{id,revision}` | project | `{html}` 或 `{svg}` |
| final | project | `{name, html}` |
| material-library | `library.view` | `{draft, entries}` |
| material-library-detail `{id}` | library | `{index, prompt}` |
| material-library-snippet `{id,snippetId}` | library | `{source}` |
| pptx-status `{deckId,revision}` | `pptx.view` | 状态、进度、错误或完成摘要及分块数 |
| pptx-chunk `{id,deckId,revision,index}` | `pptx.view` | `{data}`，校验后的 Base64 数据块 |

### React 客户端

- `usePptRoot` 要求预设为 `dsh-ppt` 且投影明确返回 `subagent === false`。投影未就绪、子会话或其他预设均不挂载 `conversation.input.dock` 的 `Dock` 和 `conversation.input.right` 的 `Research`。
- `Panel` 管理 `tabs`、`views`、`needsAction`、全屏、`perform`、`act` 和 `commit`。`readLocal` 从 localStorage 恢复会话草稿，`frameDraft` 通过 IndexedDB 保存互动页批注底图。中英文面板文案都在 `client.js` 的 `copy`，`locale/*.json` 提供插件元数据。
- 资料、技能、素材库、简报、SVG 和画板分别由 `Materials`、`DesignSkill`、`MaterialLibrary`、`Brief`、`Assets`、`Sketchpad` 负责。`ResearchToggle` 控制搜索，`ResearchCard` 展示案例数与报告。
- `Review` 先排未通过页，再排已通过页。`SlideTile` 用 `IntersectionObserver` 按需读取 `thumbnail`，`thumbnailUrl` 去除脚本、事件和动画后生成静态图。脚本绘制的空容器先展示标题，当前页 `LiveSlide` 就绪后尝试 `captureFrame`。加载失败可点击重试，页版本变化会使旧图失效。
- `RuleScope` 确认规则影响范围，`FinalDownload` 下载 HTML，`PptxDownload` 启动导出、轮询任务和下载文件。

## 9. HTML、打印和 PPTX

`src/deck.js` 的 `validateSlide` 接受模板、自由布局和 HTML。`renderSlideSvg` 渲染模板和自由布局，`src/html-slide.js` 的 `renderSlideDocument` 构造离线脚本页。HTML 通过 `slide.presentation` 或 `slide.presentationFiles` 二选一提交，`html`、`css`、`javascript` 合计不超过 256 KiB，`{{asset:编号}}` 只能引用已通过的 SVG。

`renderDeckHtml` 和 `PLAY` 负责整套课件、翻页与打印。默认 A4 横向一张纸一页 16:9 幻灯片。下载旧定稿时 `updatePrintLayout` 只更新返回内容中的打印样式，保留原文件。

### 导出链路

| 入口 | 职责 |
| --- | --- |
| `src/project.js` 的 `pptxSource` | 读取当前已定稿课件和实际引用的 SVG，计算摘要。导出完成和下载时重新检查版本与内容。 |
| `src/pptx/plan.js` 的 `validatePlan`、`exportSummary` | 检查 `slide.pptx` 的状态、跳转与淡入说明，计算额外分支数和仅保留画面的脚本页。 |
| `src/pptx/jobs.js` 的 `createPptxJobs`、`runConverter` | 每会话同一时间限一个任务，宿主最多两个，单次限 5 分钟。`staticOnly` 只从本次转换快照移除互动说明。 |
| `src/pptx/worker.js` | 独立 Node 进程，延迟加载转换器。JSON IPC 传快照、进度和结果摘要，标准输出只传 PPTX 原始字节。宿主等进程 `close` 并核对退出码、大小和 SHA-256，避免 Electron 与 Node 的 V8 序列化差异和输出截断。 |
| `src/pptx/capture.js` 的 `capturePage`、`src/pptx/measure.js` 的 `measure` | 每个状态重新挂载离线沙箱，按步骤点击并等待 `ready`。测量可编辑文本行、按钮和动画目标，再采集背景。导出启用减少动态偏好，单页验证保留实时动画。 |
| `src/pptx/convert.js` 的 `convert` | 通过 PptxGenJS 生成主讲页、隐藏分支、透明跳转区、文本框、备注和背景。含分支共最多 100 张，背景合计最多 80 MiB。 |
| `src/pptx/timing.js` 的 `finishPackage` | 校验 XML 形状编号、内部链接和隐藏状态，写入 `p:timing` 淡入时序并重新打包。 |
| `PptxDownload` 与 `pptx.view` | 运行时每秒查询进度。完成后可复制路径，或按 768 KiB 分块读取，校验后在客户端拼接成文件。任务记录在内存中，重启后原文件仍在 `output/`。 |

### 导出结果排查

- **HTML 有动画而 PPTX 没有** 先看 HTML 页是否有与 `presentation` 同级的 `pptx`。`states` 从题面重放指定步骤，`links` 连接同页状态，`builds` 为可见文字生成点击或自动淡入。任意 JavaScript、连续仿真和拖放保留在 HTML。既未设置跳转也未设置淡入的脚本页只导出采集时的画面。
- **互动采集失败** 根据页码和状态编号检查唯一选择器、`ready` 和分支导航空间。局部替换保留原说明，按钮改名时仍需用 `ppt_deck_edit` 同步更新说明。可选静态重试，HTML 定稿保持不变。
- **进程提前退出** 先查 `runConverter` 的运行时选择、退出码、数据长度和摘要，再查本地浏览器与依赖。不要向转换进程的 stdout 写日志。详见 [PPTX 导出开发说明](PPTX.md)。

## 10. 存储布局

`src/workspace.js` 的 `createProjectLocator` 优先查旧项目，未找到时在会话工作区匹配 `PPT-<课题>-<短编号>/`。短编号取项目哈希标识末 12 位。`topicName` 处理课题，`fileMentions` 解析 @ 文件。默认 `outputDir` 见 `index.js` 与 `cordis.patch.yml`。

| 位置 | 内容 |
| --- | --- |
| 项目根目录 | `Agent.md` 为教师规则，`project.json` 为审核、任务和项目状态 |
| `decks/<deckId>.json`、`decks/<deckId>.html` | 课件数据与 HTML 审阅稿 |
| `output/<课件标题>.html` | 完整定稿，同名更新。`src/output.js` 的 `outputStem` 清理文件名。无 `finalLocation` 标记的旧定稿仍从 `decks/<deckId>-final.html` 读取 |
| `output/<课件标题>-r<revision>-<后缀>.pptx` | 版本化导出，每次使用新后缀。静态版在后缀前加 `静态-` |
| `assets/`、`sketches/` | SVG 图，以及批注与草图的 PNG、SVG、JSON |
| `source/`、`tests/verify-<编号>/<毫秒>.png` | 制稿源码和验证截图。暂存版本只在对应子任务内可见 |
| `research/run-N/` | 搜索下载文件、`report.md`、`report.json` |
| `outputDir/project-<hash>/` | 旧会话项目（`createProjectLocator` 先查它） |
| `outputDir/design-skills/<imported-hash>/SKILL.md` | 共享设计技能库 |
| `<profile>/dsh-ppt/material-library/` | `catalog.json`、`items/<id>/{prompt.md,index.json,snippets/,dependencies/}`、`drafts/<sha256(session)>.json`（草稿指针）、`choices/<sha256(session)>.json`（教师确认决定） |

无 profile 时素材库退回 `outputDir/material-library/`。`src/store.js` 的 `createStore` 处理路径检查、单文件临时写入和改名。项目 JSON 与课件 JSON 分别保存，直接用通用文件工具改写会绕过审核校验。应通过 PPT 工具修改。

## 11. 测试与维护

以仓库源码目录为工作目录，使用 Node.js 24。新检出先执行 `npm ci`。浏览器测试需要本地 Chromium 或 Windows 上可用的 Edge，如需准备 Chromium，执行 `npm run pptx:browser`。

```powershell
npm test
npm pack --dry-run
git diff --check
```

当前基线有 8 个仓库测试文件、47 项测试。打包清单由 `package.json` 的 `files` 决定，预检时检查 `README.md`、`docs/` 和 `src/` 是否齐全。`test/` 仅用于源码开发。

| 测试文件 | 覆盖范围 |
| --- | --- |
| `test/agent-context.test.js` | PPT 预设依赖、首条资料、两版工具注册、角色隔离、MCP 和设计技能注入 |
| `test/visual-rules.test.js` | 主 Agent 和两类修复任务共用视觉与拆页规则、主 Agent 四档选模，搜索与独立命令不加载这些规则 |
| `test/page-fixes.test.js` | SVG 澄清、缩略图、队列、并发拆页、目录续读、读图准入、权限、版本冲突、局部替换和离线验证 |
| `test/review-client.test.js` | 子会话隐藏面板、SVG 图下问答、缩略图、拆页进度和单页提交 |
| `test/material-extraction.test.js` | 附件与 @ 文件快照、提取范围、容量和请求清理 |
| `test/print.test.js` | 横向打印分页和旧定稿样式兼容 |
| `test/pptx.test.js` | 定稿校验、互动说明、真实浏览器采集、转换、界面与下载 |
| `test/pptx-transport.test.js` | 跨运行时传输、截断、损坏和进程提前退出 |

桌面端跨运行时复测命令见 [docs/PPTX.md](PPTX.md)。自动化测试不覆盖真实模型的派发选择、MCP 服务连通性及 PowerPoint、WPS 的实际放映效果。

### 宿主接口速查

变更宿主接口时，核对实际安装版本的 `resources/app.asar` 中对应的 `@deepseek-ai/dsh-*/src/`。

| 用到的 | 来源包 | 备注 |
| --- | --- | --- |
| `ctx.sessionProjections.register` | dsh-session-projection | reducer 必须是纯函数。调整状态结构或回放语义时递增 `stateVersion`（现为 5） |
| `ctx.tools.include / register / guard / restrict` | dsh-tools | 0.3 的 `register` 不再读取第二个参数，按角色启用工具需用 `include`。`guard(exec)` 是同步的，可读到 `exec.name/arguments/agent` |
| `ctx.commands.register` | dsh-commands | 在 `agent.ctx.inject(['commands'], …)` 作用域内注册 |
| `ctx.userQuestions.ask` | dsh-user-questions | 确认卡。`detail` 为 Markdown。子 Agent 调用会抛错 |
| `ctx.attachments.readFileStream / readImage` | dsh-attachment | 只对 file/image 附件块有效 |
| `ctx.systemPrompt.section` | dsh-system-prompt | 子 Agent 每一步也会求值 |
| `ctx.connection.fetch.register` | dsh-client-connection | Client 经 `ctx.connection.rpc.call('/api', …)` 调用 |
| `ctx.subagents` | dsh-subagent | `rootOf`、`namesOf(agent).self`（根为 `lead`，子 Agent 为斜杠路径）、`interrupt(childId,{kind:'ancestor',agent})`、`listDescendants` |
| `ctx.agentTeams` | dsh-agent-team | `isEnabled`、`setEnabled`（仅根）、`createTask(root,{subject,description})`、`getTask`、`updateTask(root,{taskId,expectedRevision,action,owner?,subject?})`。Team 关闭时抛错 |
| `list_subagent_models` / `subagent` | dsh-tool-subagent | 前者查询可用模型。后者在 0.3 的参数有 `description, prompt, name?, provider?, model?, reasoning_effort?`。异步启动，结束时父会话收到 `source.kind:'subagent-settled'` 的 user 消息 |
| 原生 `wait_agent` / `send_message` | dsh-tool-subagent-control | `wait_agent` 收到任何新消息即返回（10 s–1 h）。`send_message` 可续用已结束的子 Agent |
| 原生 `web_search` / `web_fetch` | dsh-tool-web | `web_fetch` 只返回文本 |
| 用户消息里的 `@文件` | dsh-file-reference | 只是 text 块里的 `@path` / `@"path with space"`，宿主不读内容，模型自己用 `read` 打开 |

### 修改入口

- 新增 PPT 工具时同步检查 `registerTools`、`searchTools`、`roleTools`、`researchOnly` 和 `src/prompt.js`。宿主工具或 MCP 的增减另查 `src/agent-context.js` 和 `cordis.patch.yml`。
- 新增子角色时同步检查 `roleOf`、`keepTool`、`admitSubagent`、`startRun`、`subagentPrompt` 和主 Agent 的派发说明。覆盖会话创建、角色绑定和重连场景。
- 教师写操作从 `ppt-action` 进入，读操作通过 `readView`。新增面板同时更新 `tabs`、`views`、`needsAction` 与两种语言的 `copy`。修改投影结构需更新 `stateVersion`、`schema.parse` 和对应的 `viewSchema`。
- GitHub 技能、HTML 附件、外部网页和研究报告都按参考数据处理。写入 SVG 或 HTML 的文字使用 `xml()` 等对应转义。复杂层叠与动效仍需结合截图和实际放映复核。

### 维护时留意

- 工具返回值过大时可能只保留摘要。先检查 `truncated`，再用 `assetOffset`、`nextOffset` 等对应参数分段取回。单页任务结束后，原来的子会话不能再写入该页。
- 页版本与任务范围由宿主校验。圈画区域内究竟改哪些元素、是否按建议选择推理档位、是否查看分时截图由 Agent 判断。请保留教师复审环节。
- 原图下的追问、批量修改时的澄清和技能导入确认走不同路径。修改原生提问守卫时，分别验证素材审核、技能查找和普通访谈。
