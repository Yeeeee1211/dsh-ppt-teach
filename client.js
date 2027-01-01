window.__ModuleLoader__.load({
  id: '@local/dsh-ppt',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useId, useRef, useState } = React;
    const NS = 'dsh-ppt';
    const copy = {
      "zh": {
        "materials": "资料",
        "brief": "制作简报",
        "assets": "素材",
        "materialLibrary": "素材库",
        "materialLibraryHint": "在聊天框选择 /extract-material，附上一份 HTML。可以一起附上样式、脚本、图片或模型。",
        "materialLibraryScope": "当前 DSH 配置内的 PPT 会话共享。启用的参考可被推荐，每份课件仍由老师确认是否使用。",
        "materialLibraryRefresh": "刷新素材库",
        "materialLibraryEmpty": "已加入的 HTML 参考会显示在这里。",
        "materialLibraryDraft": "待确认的素材",
        "materialLibraryAdd": "加入素材库",
        "materialLibraryDiscard": "放弃草稿",
        "materialLibraryEnabled": "在素材库启用",
        "materialLibraryDeleteAsk": "删除",
        "materialLibraryDeleteConfirm": "删除后所有课件都不能再使用这份素材，无法恢复。",
        "materialLibraryDelete": "确认删除",
        "materialLibraryKeep": "保留",
        "materialLibraryDetails": "查看提示词和源码",
        "materialLibraryPrompt": "复现提示词",
        "materialLibraryIndex": "源码索引",
        "materialLibrarySource": "原文件 {name}",
        "materialLibraryLines": "{name} · 第 {first}–{last} 行 · {language}",
        "materialLibraryDependencies": "复现依赖",
        "materialLibraryLoading": "正在读取素材…",
        "materialLibraryLoadFailed": "读取素材失败。",
        "materialDependency_saved": "已保留文件",
        "materialDependency_snippet": "已保留片段",
        "materialDependency_attached": "未保留附件源码",
        "materialDependency_external": "需要另行准备",
        "materialKind_style": "样式",
        "materialKind_animation": "动画",
        "materialKind_storyboard": "分镜",
        "materialKind_layout": "布局",
        "materialKind_interaction": "交互",
        "materialKind_other": "其他",
        "review": "审核",
        "board": "画板",
        "skills": "设计技能",
        "mainSkillTitle": "HTML 课件设计",
        "mainSkillSummary": "安排整套课件的版式、图示、动效与互动。",
        "informationTechTitle": "信息技术",
        "informationTechSummary": "用代码卡片、流程图和分步演示讲清算法、程序与数字系统。",
        "skillEnabled": "在当前课件启用",
        "skillDetails": "查看技能说明",
        "createSkillHint": "在聊天框输入 /create-skill，按描述或 GitHub 链接查找设计技能。",
        "skillSource": "查看 GitHub 来源",
        "toolsNav": "PPT 工具",
        "needsAction": "待操作",
        "collapseTools": "收起工具面板",
        "fullscreen": "全屏",
        "exitFullscreen": "退出全屏",
        "fullscreenFailed": "切换全屏失败，请重试。",
        "reviewPages": "课件页列表",
        "drawingActions": "编辑画板",
        "rulesHint": "全局规则可动态修改，在当前会话中提出即可",
        "materialsHint": "把教案、学案、教材页、讲义或具体教学要点发到下方对话框。工作区里的文件可以输入 @ 选中后发送。",
        "noMaterials": "收到的资料会显示在这里。",
        "materialsReady": "资料已齐",
        "ready": "已确认",
        "loading": "正在读取课件…",
        "retry": "重试",
        "continue": "继续制作",
        "phase_materials": "收集参考资料",
        "phase_interview": "逐题了解需求",
        "phase_brief": "确认制作简报",
        "phase_assets": "逐张审核素材",
        "phase_draft": "制作课件初版",
        "phase_review": "逐页审核",
        "phase_revision": "修改课件",
        "phase_rules": "确认规则修改范围",
        "phase_final": "课件已定稿",
        "emptyBrief": "DeepSeek 问完需求后，会在这里提交简报。",
        "goal": "教学目标",
        "scenario": "使用场景",
        "style": "风格",
        "design": "设计安排",
        "count": "预计教学页数（拆页合计一页）",
        "rules": "全局规则",
        "noRules": "暂无全局规则",
        "approveBrief": "确认简报",
        "returnBrief": "退回修改",
        "feedback": "修改意见",
        "emptyAssets": "第一批 SVG 会在简报确认后出现在这里。",
        "enlargeAsset": "放大查看",
        "shrinkAsset": "缩回预览",
        "ruleDraftConflict": "所选页面有未提交的意见。先提交审核意见，再确认规则修改范围。",
        "pendingAssets": "待审核",
        "approvedAssets": "已通过",
        "approve": "通过",
        "revise": "退回修改",
        "discard": "弃用",
        "revisePlaceholder": "告诉 DeepSeek 这张图想怎么改",
        "editAssetFeedback": "补充修改意见",
        "cancelAssetEdit": "取消编辑",
        "resendAsset": "重新提交",
        "assetReply": "你的回答",
        "assetReplyHint": "可以直接回答，也可以选一项后补充说明",
        "sendAssetReply": "提交回答",
        "keepAssetFeedback": "按原意见继续",
        "assetQuestions": "{n} 张图待回答",
        "emptySlides": "初版课件生成后，可在这里逐页审核。",
        "page": "第 {n} 页",
        "slideApproved": "已通过",
        "slidePending": "待审",
        "approvePage": "通过本页",
        "approveSelected": "通过所选页",
        "selectPage": "选择本页",
        "selectAllPending": "全选可通过页",
        "selectAllPendingHint": "有未提交批注的页可先提交意见，再通过。",
        "selectAllPages": "全选页面",
        "clearSelectedPages": "取消全选",
        "overlay": "在原页上批注",
        "redraw": "重画草图",
        "playPage": "实时预览",
        "capturePage": "批注当前画面",
        "capturingPage": "正在截取画面…",
        "continueAnnotation": "继续批注",
        "captureFailed": "当前画面截取失败。可以重试，或用「重画草图」提交意见。",
        "captureMissing": "第 {n} 页的批注画面未保存。请打开该页并重新截取画面。",
        "overlayLoading": "正在载入原页…",
        "roundInProgress": "DeepSeek 正在处理本轮意见。新版完成后可以继续审核。",
        "deckNote": "跨页备注",
        "deckNotePlaceholder": "写下需要应用到多页的意见",
        "deckNoteScope": "跨页备注只随整套课件意见提交。",
        "submitAnnotated": "提交有批注的 {n} 页",
        "submitDeckFeedback": "提交整套课件意见（{n} 页）",
        "fixPage": "修复当前页面",
        "fixHint": "请先填写本页备注、圈画或重画草图",
        "fix_queued": "排队中",
        "fix_requested": "待分派",
        "fix_running": "修复中",
        "fix_failed": "未完成",
        "fixMore": "追加意见已排队",
        "fixRetry": "重试修复",
        "fixDiscard": "撤回本次意见",
        "fixPending": "待复审",
        "fixBatchWait": "单页修复完成后可提交批量意见",
        "submitBoard": "提交草图",
        "boardSent": "已提交，修改后可再次提交",
        "pageNote": "本页备注",
        "sketchNote": "草图备注",
        "notePlaceholder": "例如：这里先留个问题，让学生猜一猜",
        "pointNotes": "局部备注",
        "pointNote": "标记 {n} 的备注",
        "remove": "移除",
        "pen": "笔",
        "rect": "矩形",
        "ellipse": "圆形",
        "line": "直线",
        "arrow": "箭头",
        "text": "文字",
        "mark": "记一处",
        "erase": "橡皮",
        "ink": "深色",
        "accent": "蓝色",
        "muted": "灰色",
        "warn": "红色",
        "colors": "画笔颜色",
        "undo": "撤销",
        "clear": "清空",
        "assetLabel": "插入素材",
        "noAssetOption": "选择已通过的素材",
        "boardGuide": "拖动画图形。选「记一处」，点位置后写备注。",
        "textPlaceholder": "要写在画板上的文字",
        "noMarks": "先画一处或写一条备注。",
        "working": "正在保存…",
        "tooMany": "笔画超限 {n}/{max}。",
        "tooLarge": "草图超过 64 KB。请减少本页笔画。",
        "draftStorage": "浏览器无法保存本地草稿。提交前请保持本页打开。",
        "badImage": "画板图片生成失败，请重试。",
        "imageError": "图片加载失败，请重试。",
        "saved": "已保存。",
        "waitingDraft": "保存成功。输入框有草稿，发送草稿后点「继续制作」。",
        "ruleScope": "全局规则要修改哪些已有页面？",
        "useSelected": "确认所选页面",
        "applyLater": "应用到后续修改",
        "download": "下载定稿 HTML",
        "pptxExport": "导出 PPTX",
        "pptxAgain": "重新导出",
        "pptxStaticRetry": "改为导出静态 PPTX",
        "pptxStill": "本次为静态版，完整互动请用 HTML。",
        "pptxProgress": "导出中 {done}/{total}",
        "pptxStarting": "正在准备 PPTX…",
        "pptxDownload": "下载 PPTX",
        "pptxBranches": "将增加 {count} 张隐藏分支页。放映时请点页内按钮，各分支文字需分别修改。",
        "pptxStatic": "第 {pages} 页的脚本仅保留画面，完整互动请用 HTML。",
        "pptxSummary": "共 {total} 张 · {text} 个文本框 · {animations} 个动画 · {buttons} 个跳转",
        "pptxWarnings": "查看导出说明（{count}）",
        "copy": "复制文件路径",
        "copied": "路径已复制。",
        "exported": "定稿 HTML 已准备好。",
        "viewFailed": "读取课件失败。",
        "sessionBoard": "会话草图",
        "showDraft": "有未提交的意见",
        "doneSlides": "{done}/{total} 页已通过",
        "doneSplitSlides": "共 {pages} 个教学页 · {done}/{total} 张已通过",
        "researchToggle": "启动搜索子Agent",
        "researchToggleHint": "资料齐后派一个子 Agent 联网查找同主题课件和设计参考。课题和关键词会发给搜索服务。",
        "researchSearching": "联网搜索中…",
        "researchFound": "联网搜索找到 {n} 个案例",
        "researchPartial": "联网搜索未完整结束，已保存 {n} 个案例",
        "researchEmpty": "这次联网搜索没有找到可用案例",
        "researchInterrupted": "联网搜索已中断",
        "researchNoDownload": "当前网络使用代理，只保存了文字要点",
        "researchOpen": "查看报告",
        "researchClose": "收起报告"
      },
      "en": {
        "materials": "Materials",
        "brief": "Teaching brief",
        "assets": "Assets",
        "materialLibrary": "Reference library",
        "materialLibraryHint": "Choose /extract-material in the composer and attach one HTML file. You can also attach styles, scripts, images, or models.",
        "materialLibraryScope": "PPT sessions in this DSH profile share this library. DeepSeek can recommend enabled references for you to approve per deck.",
        "materialLibraryRefresh": "Refresh library",
        "materialLibraryEmpty": "Saved HTML references will appear here.",
        "materialLibraryDraft": "Reference to review",
        "materialLibraryAdd": "Add to library",
        "materialLibraryDiscard": "Discard draft",
        "materialLibraryEnabled": "Enable in library",
        "materialLibraryDeleteAsk": "Delete",
        "materialLibraryDeleteConfirm": "Every deck loses access to this reference. This cannot be undone.",
        "materialLibraryDelete": "Delete permanently",
        "materialLibraryKeep": "Keep",
        "materialLibraryDetails": "View prompt and source",
        "materialLibraryPrompt": "Reproduction prompt",
        "materialLibraryIndex": "Source index",
        "materialLibrarySource": "Original file {name}",
        "materialLibraryLines": "{name} · lines {first}–{last} · {language}",
        "materialLibraryDependencies": "Dependencies",
        "materialLibraryLoading": "Loading reference…",
        "materialLibraryLoadFailed": "Could not load the reference.",
        "materialDependency_saved": "File saved",
        "materialDependency_snippet": "Excerpt saved",
        "materialDependency_attached": "Attached source omitted",
        "materialDependency_external": "Obtain separately",
        "materialKind_style": "Style",
        "materialKind_animation": "Animation",
        "materialKind_storyboard": "Storyboard",
        "materialKind_layout": "Layout",
        "materialKind_interaction": "Interaction",
        "materialKind_other": "Other",
        "review": "Review",
        "board": "Sketchpad",
        "skills": "Design skills",
        "mainSkillTitle": "HTML slide design",
        "mainSkillSummary": "Plan layout, diagrams, motion and interaction across a deck.",
        "informationTechTitle": "Information technology",
        "informationTechSummary": "Teach algorithms, programming and digital systems with code cards, diagrams and step-by-step demos.",
        "skillEnabled": "Enable for this deck",
        "skillDetails": "View skill instructions",
        "createSkillHint": "Use /create-skill in chat with a design request or a GitHub link.",
        "skillSource": "View GitHub source",
        "toolsNav": "PPT tools",
        "needsAction": "Action needed",
        "collapseTools": "Collapse tools",
        "fullscreen": "Full screen",
        "exitFullscreen": "Exit full screen",
        "fullscreenFailed": "Could not switch full screen. Try again.",
        "reviewPages": "Slides",
        "drawingActions": "Edit sketch",
        "rulesHint": "Change global rules at any time by asking in this conversation.",
        "materialsHint": "Send a lesson plan, worksheet, textbook page, handout, or teaching notes in the chat below. Type @ to pick a file from the workspace.",
        "noMaterials": "Received materials appear here.",
        "materialsReady": "Materials are ready",
        "ready": "Confirmed",
        "loading": "Loading project…",
        "retry": "Retry",
        "continue": "Continue",
        "phase_materials": "Collect materials",
        "phase_interview": "Discuss the lesson",
        "phase_brief": "Confirm the teaching brief",
        "phase_assets": "Review each asset",
        "phase_draft": "Build the first draft",
        "phase_review": "Review each slide",
        "phase_revision": "Revise slides",
        "phase_rules": "Confirm which slides to revise",
        "phase_final": "Final slides ready",
        "emptyBrief": "The teaching brief appears here after DeepSeek asks about your lesson.",
        "goal": "Teaching goal",
        "scenario": "Classroom use",
        "style": "Style",
        "design": "Design plan",
        "count": "Planned pages (split slides count as one)",
        "rules": "Global rules",
        "noRules": "No global rules yet",
        "approveBrief": "Confirm brief",
        "returnBrief": "Request changes",
        "feedback": "Feedback",
        "emptyAssets": "The first SVGs appear once you confirm the brief.",
        "enlargeAsset": "Enlarge preview",
        "shrinkAsset": "Shrink preview",
        "ruleDraftConflict": "Submit your feedback on these slides before confirming the rule change.",
        "pendingAssets": "Needs review",
        "approvedAssets": "Approved",
        "approve": "Approve",
        "revise": "Request changes",
        "discard": "Discard",
        "revisePlaceholder": "Describe the changes you want",
        "editAssetFeedback": "Edit feedback",
        "cancelAssetEdit": "Cancel edit",
        "resendAsset": "Resubmit",
        "assetReply": "Your answer",
        "assetReplyHint": "Write an answer or add details to a choice",
        "sendAssetReply": "Send answer",
        "keepAssetFeedback": "Continue with the original feedback",
        "assetQuestions": "{n} awaiting an answer",
        "emptySlides": "Review each slide here once the first draft is available.",
        "page": "Slide {n}",
        "slideApproved": "Approved",
        "slidePending": "Needs review",
        "approvePage": "Approve this slide",
        "approveSelected": "Approve selected slides",
        "selectPage": "Select this slide",
        "selectAllPending": "Select all eligible slides",
        "selectAllPendingHint": "Submit unsent annotations before approving those slides.",
        "selectAllPages": "Select all slides",
        "clearSelectedPages": "Clear selection",
        "overlay": "Mark up slide",
        "redraw": "Sketch a new layout",
        "playPage": "Live preview",
        "capturePage": "Annotate this frame",
        "capturingPage": "Capturing frame…",
        "continueAnnotation": "Continue annotating",
        "captureFailed": "Could not capture the current frame. Try again or use Redraw a sketch.",
        "captureMissing": "The annotation frame for slide {n} is missing. Open that slide and capture the frame again.",
        "overlayLoading": "Loading slide…",
        "roundInProgress": "DeepSeek is working through your feedback. You can review the new version when it is ready.",
        "deckNote": "Feedback across slides",
        "deckNotePlaceholder": "Write feedback that applies across slides",
        "deckNoteScope": "Deck feedback is sent only when submitting the entire deck.",
        "submitAnnotated": "Submit {n} annotated slides",
        "submitDeckFeedback": "Submit deck feedback ({n} slides)",
        "fixPage": "Fix current slide",
        "fixHint": "Add a slide note, annotation or sketch first",
        "fix_queued": "Queued",
        "fix_requested": "Assigning",
        "fix_running": "Fixing",
        "fix_failed": "Unfinished",
        "fixMore": "Additional feedback queued",
        "fixRetry": "Retry fix",
        "fixDiscard": "Withdraw feedback",
        "fixPending": "Recheck",
        "fixBatchWait": "Submit batch feedback after slide fixes finish",
        "submitBoard": "Submit sketch",
        "boardSent": "Submitted. Edit to submit again",
        "pageNote": "Slide note",
        "sketchNote": "Sketch note",
        "notePlaceholder": "For example, leave a question here for students to discuss",
        "pointNotes": "Notes on specific areas",
        "pointNote": "Note for marker {n}",
        "remove": "Remove",
        "pen": "Pen",
        "rect": "Rectangle",
        "ellipse": "Ellipse",
        "line": "Line",
        "arrow": "Arrow",
        "text": "Text",
        "mark": "Add note",
        "erase": "Eraser",
        "ink": "Dark ink",
        "accent": "Blue",
        "muted": "Gray",
        "warn": "Red",
        "colors": "Pen color",
        "undo": "Undo",
        "clear": "Clear",
        "assetLabel": "Insert asset",
        "noAssetOption": "Choose an approved asset",
        "boardGuide": "Drag to draw. Choose Add note, click an area, and write a note.",
        "textPlaceholder": "Text to place on the sketch",
        "noMarks": "Draw or write a note first.",
        "working": "Saving…",
        "tooMany": "Stroke limit reached ({n}/{max}).",
        "tooLarge": "The sketch exceeds 64 KB. Remove some strokes and try again.",
        "draftStorage": "Local draft storage is unavailable. Keep this page open until you submit.",
        "badImage": "Could not create the sketch image. Try again.",
        "imageError": "Could not load the image. Try again.",
        "saved": "Saved.",
        "waitingDraft": "Saved. Send your current message, then select Continue.",
        "ruleScope": "Which existing slides should follow the updated rule?",
        "useSelected": "Confirm selected slides",
        "applyLater": "Apply to future revisions",
        "download": "Download final HTML",
        "pptxExport": "Export PPTX",
        "pptxAgain": "Export again",
        "pptxStaticRetry": "Export static PPTX instead",
        "pptxStill": "This is a static export. Open the HTML for full interaction.",
        "pptxProgress": "Exporting {done}/{total}",
        "pptxStarting": "Preparing PPTX…",
        "pptxDownload": "Download PPTX",
        "pptxBranches": "Adds {count} hidden slides. Use slide buttons in the show. Edit each branch separately.",
        "pptxStatic": "Scripts on slides {pages} export as stills. Open the HTML for full interaction.",
        "pptxSummary": "{total} slides · {text} text boxes · {animations} animations · {buttons} links",
        "pptxWarnings": "Export notes ({count})",
        "copy": "Copy file path",
        "copied": "Path copied.",
        "exported": "The final HTML is ready.",
        "viewFailed": "Could not load the project.",
        "sessionBoard": "Conversation sketch",
        "showDraft": "Unsubmitted feedback",
        "doneSlides": "{done}/{total} slides approved",
        "doneSplitSlides": "{pages} teaching pages · {done}/{total} slides approved",
        "researchToggle": "Research sub-agent",
        "researchToggleHint": "After materials are ready, a sub-agent searches the web for lessons on the same topic and design references. The topic and keywords are sent to the search service.",
        "researchSearching": "Searching the web…",
        "researchFound": "Web search found {n} cases",
        "researchPartial": "Web search ended early with {n} saved cases",
        "researchEmpty": "Web search found no usable cases",
        "researchInterrupted": "Web search was interrupted",
        "researchNoDownload": "A network proxy is set, so only text notes were saved",
        "researchOpen": "View report",
        "researchClose": "Hide report"
      }
    };

    const WIDTH = 1280;
    const HEIGHT = 720;
    const PALETTE = { ink: '#132c4c', accent: '#0755ba', muted: '#526886', warn: '#c32036' };
    const newDrawing = () => ({ strokes: [], regions: [], note: '' });
    const dirty = value => Boolean(value && (value.strokes.length || value.regions.some(item => item.note.trim()) || value.note.trim()));
    const svgUrl = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    const ident = prefix => prefix + '-' + crypto.randomUUID().replaceAll('-', '');
    const drawingKey = (page, mode) => (page ? page.id + '/' + (page.draftRevision ?? page.revision) : 'free/0') + '/' + mode;
    const hasPicture = drawing => Boolean(drawing?.strokes.length || drawing?.regions.some(item => item.note.trim()));
    const selectionKey = page => page.id + '/' + page.revision;
    const label = (t, key, values) => Object.entries(values).reduce((value, [name, replacement]) => value.replace('{' + name + '}', replacement), t(key));
    const emptyDraft = state => state?.phase === 'plain' && !state.draft.trim() && !state.attachmentIds.length;

    function readLocal(sessionId) {
      try {
        const source = localStorage.getItem('dsh-ppt:v1:' + sessionId);
        if (source) {
          const value = JSON.parse(source);
          if (value.drawings && typeof value.note === 'string') return value;
        }
      } catch {}
      return { drawings: {}, note: '' };
    }

    function loadImage(source) {
      return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = source;
      });
    }

    function frameDraft(sessionId, key, image) {
      return new Promise((resolve, reject) => {
        const open = indexedDB.open('dsh-ppt-review', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('frames');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          try {
            const transaction = db.transaction('frames', image === undefined ? 'readonly' : 'readwrite');
            const store = transaction.objectStore('frames');
            const id = [sessionId, key];
            const request = image === undefined ? store.get(id) : image === null ? store.delete(id) : store.put(image, id);
            transaction.oncomplete = () => { db.close(); resolve(request.result); };
            transaction.onabort = () => { db.close(); reject(transaction.error); };
          } catch (reason) {
            db.close();
            reject(reason);
          }
        };
      });
    }

    function captureFrame(frame, t) {
      return new Promise((resolve, reject) => {
        const channel = new MessageChannel();
        const finish = image => {
          clearTimeout(timer);
          channel.port1.close();
          if (typeof image === 'string' && image.startsWith('data:image/webp;base64,') && image.length <= 2 * 1024 * 1024) resolve(image);
          else reject(new Error(t('captureFailed')));
        };
        const timer = setTimeout(finish, 6000);
        channel.port1.onmessage = event => finish(event.data);
        try { frame.contentWindow.postMessage({ type: 'dsh-ppt-capture' }, '*', [channel.port2]); }
        catch { channel.port2.close(); finish(null); }
      });
    }

    function useView(read, kind, id, revision, active = true, { snippetId, keepPrevious } = {}) {
      const [state, setState] = useState({ key: null });
      const [attempt, setAttempt] = useState(0);
      const resource = kind + '/' + id + '/' + (snippetId ?? '');
      const key = resource + '/' + (revision ?? '') + '/' + attempt;
      const retry = () => setAttempt(value => value + 1);
      useEffect(() => {
        if (!active || !id) return;
        const controller = new AbortController();
        read({ kind, id, ...(revision === undefined ? {} : { revision }),
          ...(snippetId === undefined ? {} : { snippetId }) }, controller.signal)
          .then(value => {
            if (!controller.signal.aborted) setState({ key, resource, value });
          }, error => {
            if (!controller.signal.aborted) setState(previous => ({
              key, resource, error,
              value: keepPrevious && previous.resource === resource ? previous.value : undefined,
            }));
          });
        return () => controller.abort();
      }, [read, key, active, keepPrevious]);
      if (state.key === key) return { ...state, retry };
      return { value: keepPrevious && state.resource === resource ? state.value : undefined, loading: true, retry };
    }

    function drawStroke(ctx, stroke, assets, width) {
      const { x, y, w, h, x2, y2, tool } = stroke;
      ctx.strokeStyle = PALETTE[stroke.color];
      ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      switch (tool) {
        case 'pen':
          if (stroke.points.length === 1) {
            ctx.arc(stroke.points[0][0], stroke.points[0][1], width / 2, 0, Math.PI * 2);
            ctx.fill();
            return;
          }
          ctx.moveTo(...stroke.points[0]);
          for (const point of stroke.points.slice(1)) ctx.lineTo(...point);
          break;
        case 'rect':
          ctx.rect(x, y, w, h);
          break;
        case 'ellipse':
          ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
          break;
        case 'text':
          ctx.font = '28px sans-serif';
          ctx.fillText(stroke.text, x, y);
          return;
        case 'asset': {
          const image = assets.get(stroke.assetId);
          if (!image) return;
          const scale = Math.min(w / image.naturalWidth, h / image.naturalHeight);
          const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
          ctx.drawImage(image, x + (w - width) / 2, y + (h - height) / 2, width, height);
          return;
        }
        case 'arrow':
        case 'line':
          ctx.moveTo(x, y);
          ctx.lineTo(x2, y2);
          if (tool === 'arrow') {
            const angle = Math.atan2(y2 - y, x2 - x);
            for (const offset of [-0.52, 0.52]) {
              ctx.moveTo(x2, y2);
              ctx.lineTo(x2 - 19 * Math.cos(angle + offset), y2 - 19 * Math.sin(angle + offset));
            }
          }
          break;
      }
      ctx.stroke();
    }

    function paint(canvas, draft, background, assets, temporary) {
      const ctx = canvas.getContext('2d');
      const displayScale = canvas.clientWidth ? WIDTH / canvas.clientWidth : 1;
      const lineWidth = Math.max(4, 1.5 * displayScale);
      const markerRadius = Math.max(16, 7 * displayScale);
      const markerFont = Math.max(16, 9 * displayScale);
      ctx.fillStyle = '#eef3fa';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      if (background) ctx.drawImage(background, 0, 0, WIDTH, HEIGHT);
      for (const stroke of draft.strokes) drawStroke(ctx, stroke, assets, lineWidth);
      if (temporary) drawStroke(ctx, temporary, assets, lineWidth);
      draft.regions.forEach((marker, index) => {
        ctx.fillStyle = '#b52137';
        ctx.beginPath();
        ctx.arc(marker.x, marker.y, markerRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = 'bold ' + markerFont + 'px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(String(index + 1), marker.x, marker.y);
      });
      ctx.textAlign = 'start';
      ctx.textBaseline = 'alphabetic';
    }

    async function imageResources(read, source, ids, signal) {
      const background = source ? await loadImage(source) : null;
      const assets = await Promise.all(ids.map(async id => {
        const result = await read({ kind: 'asset', id }, signal);
        return [id, await loadImage(svgUrl(result.svg))];
      }));
      return { background, assets: new Map(assets) };
    }

    async function imageAttachment(t, read, source, drawing, id) {
      const canvas = document.createElement('canvas');
      canvas.width = WIDTH;
      canvas.height = HEIGHT;
      const ids = [...new Set(drawing.strokes.filter(stroke => stroke.tool === 'asset').map(stroke => stroke.assetId))];
      const { background, assets } = await imageResources(read, source, ids);
      paint(canvas, drawing, background, assets);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error(t('badImage'));
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',', 2)[1]);
        reader.onerror = () => reject(new Error(t('badImage')));
        reader.readAsDataURL(blob);
      });
      return { type: 'image', mediaType: 'image/png', name: id + '.png', data };
    }

    const ICON_PATHS = {
      materials: 'M4 20h16a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1h-7L10 4H4a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1Z M7 12h10 M7 16h6',
      brief: 'M5 21V3h10l4 4v14H5Z M14 3v5h5 M8 12h8 M8 16h8',
      assets: 'M3 5h18v14H3z M3 16l5-5 4 4 3-3 6 5 M16.5 8.5h.1',
      materialLibrary: 'M3 8h18v12H3z M3 8l2-4h14l2 4 M10 12h4 M7 16h10',
      review: 'M9 5H5v16h14V5h-4 M9 3h6v4H9z M8 14l2.5 2.5L16 11',
      board: 'M3 4h18v13H3z M8 21h8 M12 17v4 M7 12l3-3 2 2 4-4',
      skills: 'M12 3l2.3 5.7L20 11l-5.7 2.3L12 19l-2.3-5.7L4 11l5.7-2.3L12 3Z M19 16v4m-2-2h4',
      play: 'M8 5v14l11-7L8 5Z',
      pen: 'M4 20l4-.9L20 7l-3-3L5 16l-1 4Z M14 7l3 3',
      rect: 'M4 5h16v14H4z',
      ellipse: 'M4 12a8 6 0 1 0 16 0a8 6 0 1 0-16 0Z',
      line: 'M5 18 19 6',
      arrow: 'M5 18 19 6 M13 6h6v6',
      text: 'M5 7V5h14v2 M12 5v14 M9 19h6',
      mark: 'M20 14a2 2 0 0 1-2 2h-7l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2Z M8 10h8',
      erase: 'M3 14l9-9a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-6 6H8l-5-5Z M8 10l9 9 M14 19h7',
      undo: 'M8 6 3 11l5 5 M4 11h10a5 5 0 0 1 0 10h-2',
      clear: 'M4 6h16 M9 6V4h6v2 M6 6l1 14h10l1-14 M10 10v6 M14 10v6',
      check: 'm5 12 4 4L19 6',
      collapse: 'm6 14 6-6 6 6',
      fullscreen: 'M9 4H4v5 M15 4h5v5 M20 15v5h-5 M4 15v5h5',
      exitFullscreen: 'M4 9h5V4 M20 9h-5V4 M15 20v-5h5 M9 20v-5H4',
      download: 'M12 3v12 M8 11l4 4 4-4 M4 16v4h16v-4',
      copy: 'M9 9h11v11H9z M15 5H5v10',
      search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z M20 20l-4.2-4.2',
    };

    function icon(name) {
      return h('svg', {
        className: 'dppt-icon', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.65, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false,
      }, h('path', { d: ICON_PATHS[name] }));
    }

    function button(text, action, opts = {}) {
      const { primary, className, glyph, ...props } = opts;
      return h('button', {
        type: 'button', className: ['dppt-button', primary && 'dppt-primary', className].filter(Boolean).join(' '),
        onClick: action, ...props,
      }, glyph && icon(glyph), text);
    }

    function toolButton(t, name, action, props = {}) {
      const { showName, ...options } = props;
      return button(showName ? t(name) : null, action, {
        className: showName ? 'dppt-mark-button' : 'dppt-icon-button',
        glyph: name, title: t(name), 'aria-label': t(name), ...options,
      });
    }

    function point(canvas, event) {
      const rect = canvas.getBoundingClientRect();
      return [Math.max(0, Math.min(WIDTH, Math.round((event.clientX - rect.left) * WIDTH / rect.width))),
        Math.max(0, Math.min(HEIGHT, Math.round((event.clientY - rect.top) * HEIGHT / rect.height)))];
    }

    function hit(stroke, [x, y]) {
      const near = (px, py) => Math.hypot(px - x, py - y) < 28;
      if (stroke.tool === 'pen') return stroke.points.some(([px, py]) => near(px, py));
      if (stroke.tool === 'text') return x >= stroke.x - 12 && x <= stroke.x + Math.min(420, stroke.text.length * 24) && Math.abs(y - stroke.y) < 34;
      const right = stroke.x2 ?? stroke.x + stroke.w;
      const bottom = stroke.y2 ?? stroke.y + stroke.h;
      return x >= Math.min(stroke.x, right) - 15 && x <= Math.max(stroke.x, right) + 15
        && y >= Math.min(stroke.y, bottom) - 15 && y <= Math.max(stroke.y, bottom) + 15;
    }

    function Sketchpad({ t, read, source, drawing, onChange, assets, limits, disabled, noteLabel, extraNotes }) {
      const canvas = useRef(null);
      const undo = useRef([]);
      const gesture = useRef(null);
      const recentImages = useRef({ background: null, assets: new Map() });
      const drawingRef = useRef(drawing);
      drawingRef.current = drawing;
      const raf = useRef(null);
      const [tool, setTool] = useState('pen');
      const [color, setColor] = useState('ink');
      const [inkText, setInkText] = useState('');
      const [assetId, setAssetId] = useState('');
      const [imageFailed, setImageFailed] = useState(false);
      const inserted = [...new Set([...drawing.strokes.filter(stroke => stroke.tool === 'asset').map(stroke => stroke.assetId), ...(assetId ? [assetId] : [])])].join(',');
      const full = drawing.strokes.length >= limits.maxStrokes;
      const tooLarge = new TextEncoder().encode(JSON.stringify(drawing)).length > limits.maxSketchBytes - 300;

      const redraw = useCallback(() => {
        if (canvas.current) paint(canvas.current, drawingRef.current, recentImages.current.background, recentImages.current.assets, gesture.current?.stroke);
      }, []);
      useEffect(() => { redraw(); }, [drawing, redraw]);
      useEffect(() => {
        const observer = new ResizeObserver(redraw);
        observer.observe(canvas.current);
        return () => observer.disconnect();
      }, [redraw]);
      useEffect(() => {
        const controller = new AbortController();
        setImageFailed(false);
        imageResources(read, source, inserted ? inserted.split(',') : [], controller.signal)
          .then(value => {
            if (controller.signal.aborted) return;
            recentImages.current = value;
            if (canvas.current) paint(canvas.current, drawingRef.current, value.background, value.assets, gesture.current?.stroke);
          }, () => { if (!controller.signal.aborted) setImageFailed(true); });
        return () => controller.abort();
      }, [read, source, inserted]);
      useEffect(() => () => { if (raf.current !== null) cancelAnimationFrame(raf.current); }, []);

      function change(next) {
        undo.current = [...undo.current.slice(-28), drawing];
        onChange(next);
      }

      function undoOne() {
        const prior = undo.current.pop();
        if (!prior) return;
        // Undo reverts marks. Notes typed since then stay as they are now.
        const notes = new Map(drawing.regions.map(region => [region.id, region.note]));
        onChange({ ...prior, note: drawing.note,
          regions: prior.regions.map(region => notes.has(region.id) ? { ...region, note: notes.get(region.id) } : region) });
      }

      function down(event) {
        if (disabled || event.button !== 0 || gesture.current) return;
        const [x, y] = point(event.currentTarget, event);
        if (tool === 'erase') {
          const index = drawing.strokes.findLastIndex(stroke => hit(stroke, [x, y]));
          if (index >= 0) change({ ...drawing, strokes: drawing.strokes.filter((_, i) => i !== index) });
          return;
        }
        if (tool === 'mark') {
          if (drawing.regions.length < 20) change({ ...drawing, regions: [...drawing.regions, { id: ident('mark'), x, y, note: '' }] });
          return;
        }
        if (full || tooLarge) return;
        const stroke = { id: ident('stroke'), tool, color };
        if (tool === 'text' && inkText.trim()) {
          change({ ...drawing, strokes: [...drawing.strokes, { ...stroke, x, y, text: inkText.trim() }] });
          return;
        }
        if (tool === 'text' || (tool === 'asset' && !assetId)) return;
        if (tool === 'pen') stroke.points = [[x, y]];
        else if (tool === 'line' || tool === 'arrow') Object.assign(stroke, { x, y, x2: x, y2: y });
        else Object.assign(stroke, { x, y, w: 0, h: 0, ...(tool === 'asset' ? { assetId } : {}) });
        gesture.current = { pointerId: event.pointerId, start: [x, y], stroke };
        event.currentTarget.setPointerCapture(event.pointerId);
        redraw();
      }

      function move(event) {
        const current = gesture.current;
        if (!current || current.pointerId !== event.pointerId) return;
        const [x, y] = point(event.currentTarget, event);
        const [sx, sy] = current.start;
        const stroke = current.stroke;
        if (stroke.tool === 'pen') {
          const [lastX, lastY] = stroke.points.at(-1);
          if (stroke.points.length < 500 && Math.hypot(lastX - x, lastY - y) >= 5) stroke.points.push([x, y]);
        } else if (stroke.tool === 'line' || stroke.tool === 'arrow') {
          Object.assign(stroke, { x2: x, y2: y });
        } else {
          Object.assign(stroke, { x: Math.min(sx, x), y: Math.min(sy, y), w: Math.abs(sx - x), h: Math.abs(sy - y) });
        }
        if (raf.current === null) raf.current = requestAnimationFrame(() => { raf.current = null; redraw(); });
      }

      function up(event) {
        if (gesture.current?.pointerId !== event.pointerId) return;
        move(event);
        const { stroke } = gesture.current;
        gesture.current = null;
        if (stroke.tool === 'asset' && (stroke.w < 8 || stroke.h < 8)) {
          stroke.w = Math.min(260, WIDTH - stroke.x);
          stroke.h = Math.min(170, HEIGHT - stroke.y);
        }
        if (stroke.w === 0 || stroke.h === 0) return redraw();
        change({ ...drawing, strokes: [...drawing.strokes, stroke] });
      }

      const issue = imageFailed ? t('imageError') : tooLarge ? t('tooLarge')
        : full ? label(t, 'tooMany', { n: drawing.strokes.length, max: limits.maxStrokes }) : '';
      return h('div', { className: 'dppt-sketch' },
        h('div', { className: 'dppt-toolbox' },
          h('div', { className: 'dppt-toolgroup', role: 'group', 'aria-label': t('board') },
            ['pen', 'rect', 'ellipse', 'line', 'arrow', 'text', 'mark', 'erase'].map(key =>
              toolButton(t, key, () => setTool(key), { key, disabled, showName: key === 'mark', 'aria-pressed': tool === key }))),
          h('div', { className: 'dppt-toolgroup dppt-swatches', role: 'group', 'aria-label': t('colors') },
            Object.entries(PALETTE).map(([key, value]) =>
              button(h('span', { className: 'dppt-swatch', style: { backgroundColor: value }, 'aria-hidden': true }),
                () => setColor(key), { key, disabled, className: 'dppt-swatch-button', title: t(key), 'aria-label': t(key), 'aria-pressed': key === color }))),
          h('div', { className: 'dppt-toolgroup', role: 'group', 'aria-label': t('drawingActions') },
            toolButton(t, 'undo', undoOne, { disabled: disabled || !undo.current.length }),
            toolButton(t, 'clear', () => change({ ...drawing, strokes: [], regions: [] }),
              { disabled: disabled || (!drawing.strokes.length && !drawing.regions.length) })),
          assets.length > 0 && h('div', { className: 'dppt-asset-picker' },
            h('select', {
              'aria-label': t('assetLabel'), value: assetId, disabled,
              onChange: event => {
                const id = event.target.value;
                setAssetId(id);
                setTool(id ? 'asset' : 'pen');
              },
            }, h('option', { value: '' }, t('noAssetOption')), assets.map(asset => h('option', { key: asset.id, value: asset.id }, asset.name))),
            assetId && button(null, () => setTool('asset'), {
              glyph: 'assets', className: 'dppt-icon-button', title: t('assetLabel'), 'aria-label': t('assetLabel'), disabled, 'aria-pressed': tool === 'asset',
            }))),
        tool === 'text' && h('input', {
          className: 'dppt-board-text', type: 'text', maxLength: 160, value: inkText, disabled,
          placeholder: t('textPlaceholder'), 'aria-label': t('textPlaceholder'),
          onChange: event => setInkText(event.target.value),
        }),
        h('div', { className: 'dppt-editor-grid' },
          h('div', { className: 'dppt-sheet' },
            h('canvas', {
              ref: canvas, className: 'dppt-canvas', width: WIDTH, height: HEIGHT, 'aria-label': t('board'),
              onPointerDown: down, onPointerMove: move, onPointerUp: up,
              onPointerCancel: () => { gesture.current = null; redraw(); },
            })),
          h('div', { className: 'dppt-editor-notes' },
            h('label', { className: 'dppt-field' }, noteLabel,
              h('textarea', {
                rows: 2, maxLength: 2000, value: drawing.note, disabled, placeholder: t('notePlaceholder'),
                onChange: event => onChange({ ...drawing, note: event.target.value }),
              })),
            drawing.regions.length > 0 && h('div', { className: 'dppt-regions', 'aria-label': t('pointNotes') },
              drawing.regions.map((region, index) => h('div', { key: region.id, className: 'dppt-area-note' },
                h('label', { className: 'dppt-field' }, label(t, 'pointNote', { n: index + 1 }),
                  h('textarea', {
                    rows: 1, maxLength: 500, value: region.note, disabled,
                    onChange: event => onChange({ ...drawing, regions: drawing.regions.map(item =>
                      item.id === region.id ? { ...item, note: event.target.value } : item) }),
                  })),
                button(t('remove'), () => change({ ...drawing, regions: drawing.regions.filter(item => item.id !== region.id) }),
                  { disabled, className: 'dppt-quiet' })))),
            extraNotes,
            h('p', { className: issue ? 'dppt-editor-error' : 'dppt-editor-hint', role: issue ? 'status' : undefined }, issue || t('boardGuide')))));

    }


    function Materials({ t, data, busy, act }) {
      return h(React.Fragment, null,
        h('p', { className: 'dppt-muted' }, t('materialsHint')),
        data.materials.length
          ? h('ul', { className: 'dppt-material-list' }, data.materials.map(item =>
            h('li', { key: item.id }, icon('brief'), h('span', null, item.name))))
          : h('p', { className: 'dppt-muted' }, t('noMaterials')),
        button(t(data.stage === 'materials' ? 'materialsReady' : 'ready'), () => act({ action: 'materials-ready' }), {
          primary: data.stage === 'materials', disabled: busy || !data.materials.length || data.stage !== 'materials',
          'data-action-needed': data.stage === 'materials' && data.materials.length > 0 ? 'true' : undefined,
        }));
    }

    function DesignSkill({ t, skill, busy, act, read }) {
      const [expanded, setExpanded] = useState(false);
      const result = useView(read, 'skill', skill.id, undefined, expanded);
      const informationTechnology = skill.id === 'information-technology';
      const title = skill.source ? skill.title : t(informationTechnology ? 'informationTechTitle' : 'mainSkillTitle');
      const summary = skill.source ? skill.summary : t(informationTechnology ? 'informationTechSummary' : 'mainSkillSummary');
      return h('article', { className: 'dppt-skill' },
        h('div', { className: 'dppt-skill-header' },
          h('div', null, h('h3', null, title),
            h('p', { className: 'dppt-muted' }, summary),
            skill.source && h('a', { className: 'dppt-skill-source', href: skill.source, target: '_blank', rel: 'noopener noreferrer',
              'aria-label': t('skillSource') + ' · ' + title }, t('skillSource'))),
          h('label', { className: 'dppt-skill-toggle' },
            h('input', {
              type: 'checkbox', checked: skill.enabled, disabled: busy,
              'aria-label': title + ' · ' + t('skillEnabled'),
              onChange: event => act({ action: 'skill-setting', id: skill.id, enabled: event.target.checked }),
            }), t('skillEnabled'))),
        h('details', { onToggle: event => setExpanded(event.currentTarget.open) },
          h('summary', null, t('skillDetails')),
          result.value ? h('pre', { className: 'dppt-skill-content' }, result.value.content)
            : h('div', { className: 'dppt-row' },
              h('span', { className: 'dppt-muted', role: 'status' }, t(result.error ? 'viewFailed' : 'loading')),
              result.error && button(t('retry'), result.retry))));
    }

    function MaterialViewStatus({ t, result }) {
      return h('div', { className: 'dppt-row' },
        h('span', { className: 'dppt-muted', role: 'status' }, t(result.error ? 'materialLibraryLoadFailed' : 'materialLibraryLoading')),
        result.error && button(t('retry'), result.retry));
    }

    function MaterialSnippet({ t, read, entryId, snippet }) {
      const [open, setOpen] = useState(false);
      const result = useView(read, 'material-library-snippet', entryId, undefined, open, { snippetId: snippet.id });
      return h('details', { onToggle: event => setOpen(event.currentTarget.open) },
        h('summary', null, t('materialKind_' + snippet.kind) + ' · ' + snippet.title),
        h('p', { className: 'dppt-muted' }, label(t, 'materialLibraryLines', {
          name: snippet.sourceName, first: snippet.firstLine, last: snippet.lastLine, language: snippet.language,
        })),
        result.value ? h('pre', { className: 'dppt-material-code' }, h('code', null, result.value.source))
          : open && h(MaterialViewStatus, { t, result }));
    }

    function MaterialDetails({ t, read, result }) {
      if (!result.value) return h(MaterialViewStatus, { t, result });
      const { index, prompt } = result.value;
      return h('div', { className: 'dppt-material-detail' },
        h('h4', null, t('materialLibraryPrompt')),
        h('pre', { className: 'dppt-skill-content dppt-material-prompt' }, prompt),
        h('h4', null, t('materialLibraryIndex')),
        index.snippets.map(snippet => h(MaterialSnippet, { t, read, entryId: index.id, snippet, key: snippet.id })),
        index.dependencies.length > 0 && h(React.Fragment, null,
          h('h4', null, t('materialLibraryDependencies')),
          h('ul', { className: 'dppt-dependency-list' }, index.dependencies.map(item =>
            h('li', { key: item.id },
              h('strong', null, item.reference),
              h('span', { className: 'dppt-muted' }, ' · ' + t('materialDependency_' + item.status)),
              h('p', null, item.usage))))));
    }

    function MaterialCard({ t, read, busy, act, entry, draft = false }) {
      const [expanded, setExpanded] = useState(false);
      const [confirming, setConfirming] = useState(false);
      const result = useView(read, 'material-library-detail', entry.id, undefined, draft || expanded);
      return h('article', { className: 'dppt-skill dppt-material-card', 'data-draft': draft ? 'true' : undefined },
        draft && h('p', { className: 'dppt-material-review' }, t('materialLibraryDraft')),
        h('div', { className: 'dppt-skill-header' },
          h('div', { className: 'dppt-material-summary' },
            h('h3', null, entry.title),
            h('p', { className: 'dppt-muted' }, entry.summary),
            h('p', { className: 'dppt-muted' }, entry.kinds.map(kind => t('materialKind_' + kind)).join(' · '),
              ' · ', label(t, 'materialLibrarySource', { name: entry.sourceName }))),
          !draft && h('label', { className: 'dppt-skill-toggle' },
            h('input', {
              type: 'checkbox', checked: entry.enabled, disabled: busy,
              'aria-label': entry.title + ' · ' + t('materialLibraryEnabled'),
              onChange: event => act({ action: 'material-library-setting', id: entry.id, enabled: event.target.checked }),
            }), t('materialLibraryEnabled'))),
        draft ? h(React.Fragment, null,
          h('div', { className: 'dppt-row dppt-material-actions' },
            button(t('materialLibraryAdd'), () => act({ action: 'material-library-add', id: entry.id }),
              { primary: true, disabled: busy || !result.value }),
            button(t('materialLibraryDiscard'), () => act({ action: 'material-library-discard', id: entry.id }), { disabled: busy })),
          h(MaterialDetails, { t, read, result }))
          : h(React.Fragment, null,
            h('details', { onToggle: event => setExpanded(event.currentTarget.open) },
              h('summary', null, t('materialLibraryDetails')),
              expanded && h(MaterialDetails, { t, read, result })),
            h('div', { className: 'dppt-row dppt-material-actions' }, confirming
              ? h(React.Fragment, null,
                h('span', { className: 'dppt-muted', role: 'status' }, t('materialLibraryDeleteConfirm')),
                button(t('materialLibraryDelete'), () => act({ action: 'material-library-delete', id: entry.id }), { disabled: busy }),
                button(t('materialLibraryKeep'), () => setConfirming(false), { disabled: busy }))
              : button(t('materialLibraryDeleteAsk'), () => setConfirming(true), { disabled: busy }))));
    }

    function MaterialLibrary({ t, read, refresh, busy, act }) {
      const [focusRefresh, setFocusRefresh] = useState(0);
      const result = useView(read, 'material-library', 'catalog', refresh + '/' + focusRefresh, true, { keepPrevious: true });
      useEffect(() => {
        const onFocus = () => setFocusRefresh(value => value + 1);
        window.addEventListener('focus', onFocus);
        return () => window.removeEventListener('focus', onFocus);
      }, []);
      const locked = busy || result.loading || Boolean(result.error);
      return h(React.Fragment, null,
        h('div', { className: 'dppt-skill-header' },
          h('div', { className: 'dppt-material-summary' },
            h('p', { className: 'dppt-muted' }, t('materialLibraryHint')),
            h('p', { className: 'dppt-muted' }, t('materialLibraryScope'))),
          !result.error && button(t('materialLibraryRefresh'), result.retry, { disabled: busy || result.loading })),
        (!result.value || result.error) && h(MaterialViewStatus, { t, result }),
        result.value && h(React.Fragment, null,
          result.value.draft && h(MaterialCard, { t, read, act, busy: locked, entry: result.value.draft, draft: true, key: result.value.draft.id }),
          result.value.entries.map(entry => h(MaterialCard, { t, read, act, busy: locked, entry, key: entry.id })),
          !result.value.draft && !result.value.entries.length && h('p', { className: 'dppt-muted' }, t('materialLibraryEmpty'))));
    }

    function Brief({ t, data, busy, act }) {
      const [feedback, setFeedback] = useState('');
      const brief = data.brief;
      const rulesHint = h('p', { className: 'dppt-rules-hint' }, t('rulesHint'));
      if (!brief) return h(React.Fragment, null, h('p', { className: 'dppt-muted' }, t('emptyBrief')), rulesHint);
      return h(React.Fragment, null,
        h('h3', null, brief.title),
        h('dl', { className: 'dppt-brief' },
          ['goal', 'scenario', 'style', ...(brief.design ? ['design'] : []), 'count'].map(key => h(React.Fragment, { key },
            h('dt', null, t(key)), h('dd', null, key === 'count' ? brief.slideCount : brief[key])))),
        h('h4', null, t('rules')),
        rulesHint,
        brief.rules.length
          ? h('ul', { className: 'dppt-list' }, brief.rules.map((rule, index) => h('li', { key: index }, rule)))
          : h('p', { className: 'dppt-muted' }, t('noRules')),
        brief.status === 'pending' && h(React.Fragment, null,
          h('label', { className: 'dppt-field' }, t('feedback'),
            h('textarea', { rows: 2, maxLength: 1500, disabled: busy, value: feedback, onChange: event => setFeedback(event.target.value) })),
          h('div', { className: 'dppt-row' },
            button(t('approveBrief'), () => act({ action: 'brief-review', id: brief.id, decision: 'approve' }), { primary: true, disabled: busy }),
            button(t('returnBrief'), () => act({ action: 'brief-review', id: brief.id, decision: 'revise', note: feedback }), { disabled: busy }))),
        brief.status === 'revise' && brief.feedback && h('p', { className: 'dppt-muted' }, brief.feedback));
    }

    function AssetFeedback({ t, asset, act, busy }) {
      const pending = asset.question;
      const [option, setOption] = useState(undefined);
      const [note, setNote] = useState(pending ? '' : asset.feedback);
      const [editing, setEditing] = useState(false);
      const submit = () => act({ action: 'asset-review', id: asset.id, note,
        ...(pending ? { decision: 'answer', questionId: pending.id, option } : { decision: 'revise' }) });
      return h('div', { className: 'dppt-asset-feedback' },
        !editing && h('p', { className: 'dppt-muted' }, asset.feedback || t('revise')),
        asset.clarification && h('p', null, asset.clarification.question, ' · ', asset.clarification.answer),
        pending && h('div', { className: 'dppt-asset-question', role: 'group', 'aria-label': pending.question },
          h('strong', null, pending.question),
          pending.options.map((text, index) => button(text, () => setOption(option === index ? undefined : index), {
            key: index, 'aria-pressed': option === index, disabled: busy,
          }))),
        (pending || editing) && h('label', { className: 'dppt-field' }, t(pending ? 'assetReply' : 'feedback'),
          h('textarea', { rows: 2, maxLength: 1000, value: note, disabled: busy,
            placeholder: t(pending ? pending.options.length ? 'assetReplyHint' : 'assetReply' : 'revisePlaceholder'),
            onChange: event => setNote(event.target.value) })),
        h('div', { className: 'dppt-row' },
          pending || editing ? button(t(pending ? 'sendAssetReply' : 'resendAsset'), submit, {
            primary: true, disabled: busy || (option === undefined && !note.trim()),
          }) : button(t('editAssetFeedback'), () => setEditing(true), { disabled: busy }),
          pending && button(t('keepAssetFeedback'), () => act({ action: 'asset-review', id: asset.id,
            decision: 'answer', questionId: pending.id, note: t('keepAssetFeedback') }), { disabled: busy }),
          editing ? button(t('cancelAssetEdit'), () => { setNote(asset.feedback); setEditing(false); }, { disabled: busy })
            : button(t('discard'), () => act({ action: 'asset-review', id: asset.id, decision: 'discard' }), { disabled: busy })));
    }

    function AssetCard({ t, read, asset, act, busy }) {
      const result = useView(read, 'asset', asset.id);
      const [feedback, setFeedback] = useState('');
      const [revise, setRevise] = useState(false);
      const [zoom, setZoom] = useState(false);
      const [decoded, setDecoded] = useState(null);
      const [broken, setBroken] = useState(false);
      const previewReady = Boolean(result.value && result.key === decoded && !broken);
      const action = decision => act({ action: 'asset-review', id: asset.id, decision, note: feedback });
      const retry = () => {
        setBroken(false);
        setDecoded(null);
        result.retry();
      };
      return h('article', { className: zoom ? 'dppt-asset dppt-zoom' : 'dppt-asset',
        'data-question': asset.question ? 'true' : undefined },
        h('div', { className: 'dppt-asset-head' },
          h('h4', { title: asset.name }, asset.name),
          (result.error || broken) && button(t('retry'), retry, { className: 'dppt-quiet' }),
          previewReady && button(t(zoom ? 'shrinkAsset' : 'enlargeAsset'), () => setZoom(value => !value), { className: 'dppt-quiet', 'aria-expanded': zoom })),
        h('div', { className: 'dppt-asset-preview' },
          result.value && !broken
            ? h('img', { key: result.key, src: svgUrl(result.value.svg), alt: asset.name, onLoad: () => setDecoded(result.key), onError: () => setBroken(true) })
            : h('p', { className: 'dppt-muted' }, t(result.error || broken ? 'imageError' : 'loading'))),
        asset.status === 'pending' && h(React.Fragment, null,
          revise && h('label', { className: 'dppt-field' }, t('feedback'),
            h('textarea', {
              rows: 2, maxLength: 1000, placeholder: t('revisePlaceholder'), disabled: busy, value: feedback,
              onChange: event => setFeedback(event.target.value),
            })),
          h('div', { className: 'dppt-row' },
            button(t('approve'), () => action('approve'), { primary: true, disabled: busy || !previewReady }),
            button(t('revise'), () => revise ? action('revise') : setRevise(true), { disabled: busy }),
            button(t('discard'), () => action('discard'), { disabled: busy }))),
        asset.status === 'revise' && h(AssetFeedback, { key: asset.question?.id ?? asset.feedback, t, asset, act, busy }));
    }

    function Assets({ t, read, data, busy, act }) {
      if (!data.assets.length) return h('p', { className: 'dppt-muted' }, t('emptyAssets'));
      const pending = data.assets.filter(asset => asset.status === 'pending' || asset.status === 'revise');
      const groups = [
        ['pendingAssets', [...pending.filter(asset => asset.question), ...pending.filter(asset => !asset.question)]],
        ['approvedAssets', data.assets.filter(asset => asset.status === 'approved')],
      ];
      return h(React.Fragment, null, groups.map(([title, assets]) => assets.length > 0 &&
        h('section', { key: title }, h('h4', { className: 'dppt-title' }, t(title)),
          h('div', { className: 'dppt-assets' }, assets.map(asset => h(AssetCard, { key: asset.id, t, read, asset, busy, act }))))));
    }

    // Keep slide markup in an inert template. Only the resulting image URL is
    // used in the dock. Scrolling the rail must never start more slide scripts.
    function thumbnailUrl({ svg, html, css, scripted }) {
      if (svg) return svgUrl(svg);
      const template = document.createElement('template');
      template.innerHTML = html;
      const content = template.content;
      for (const node of content.querySelectorAll('script,meta,base,link,iframe,frame,object,embed,portal,template,animate,animateTransform,animateMotion,set')) node.remove();
      // A script-only canvas or empty mount point has no static frame to show.
      if (scripted && !content.textContent.trim() && !content.querySelector('img,svg,image,math')) return null;
      for (const node of content.querySelectorAll('*')) {
        for (const attr of [...node.attributes]) {
          if (/^on/i.test(attr.name)) node.removeAttribute(attr.name);
        }
      }
      const doc = content.ownerDocument;
      const root = doc.createElement('html');
      root.lang = 'zh-CN';
      const style = doc.createElement('style');
      style.textContent = css + '\n*,*::before,*::after{animation:none!important;transition:none!important}';
      const body = doc.createElement('body');
      body.append(content);
      root.append(style, body);
      const markup = new XMLSerializer().serializeToString(root);
      return svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">'
        + '<foreignObject width="1280" height="720">' + markup + '</foreignObject></svg>');
    }

    function SlideTile({ t, read, page, liveFrame, active, selected, modified, onSelect, onToggle, disabled }) {
      const tile = useRef(null);
      const [seen, setSeen] = useState(false);
      useEffect(() => {
        if (!tile.current || seen) return;
        if (typeof IntersectionObserver === 'undefined') { setSeen(true); return; }
        const observer = new IntersectionObserver(items => {
          if (items.some(item => item.isIntersecting)) setSeen(true);
        });
        observer.observe(tile.current);
        return () => observer.disconnect();
      }, [seen]);
      const readThumbnail = useCallback(async (request, signal) => {
        const value = await read(request, signal);
        if (!signal.aborted) return thumbnailUrl(value);
      }, [read]);
      const result = useView(readThumbnail, 'thumbnail', page.id, page.revision, seen);
      const [broken, setBroken] = useState(null);
      const failed = result.error || (result.key && broken === result.key);
      const [snapshot, setSnapshot] = useState(null);
      const src = snapshot && snapshot.key === result.key ? snapshot.url : result.value;
      useEffect(() => {
        // Reuse the active sandbox once for pages whose content is drawn by JS.
        if (src !== null || !liveFrame?.current) return;
        let cancelled = false;
        const frame = liveFrame.current;
        const timer = setTimeout(async () => {
          try {
            const url = await captureFrame(frame, t);
            if (!cancelled) setSnapshot({ key: result.key, url });
          } catch { /* Keep the page title if the sandbox cannot supply an image. */ }
        }, 200);
        return () => { cancelled = true; clearTimeout(timer); };
      }, [src, liveFrame, result.key, t]);
      const recheck = !page.approved && page.draftRevision < page.revision;
      const status = t(page.fix ? 'fix_' + page.fix.status : page.approved ? 'slideApproved' : recheck ? 'fixPending' : 'slidePending');
      return h('div', { className: 'dppt-slide-tile', ref: tile },
        button(h(React.Fragment, null,
          h('span', { className: 'dppt-slide-preview' },
            src && !failed
              ? h('img', { key: result.key, src, alt: '', draggable: false, onError: () => setBroken(result.key) })
              : h('span', { className: 'dppt-slide-placeholder' }, page.title || label(t, 'page', { n: page.number }))),
          h('span', { className: 'dppt-slide-label' }, label(t, 'page', { n: page.number }),
            (page.approved || modified) && h('span', { className: page.approved && !modified ? 'dppt-complete' : 'dppt-muted' },
              icon(modified ? 'pen' : 'check')))),
        () => { if (failed) result.retry(); onSelect(); }, {
          className: 'dppt-slide-button', 'aria-pressed': active, 'data-review-status': page.approved ? 'approved' : 'pending',
          title: [page.title, status].filter(Boolean).join(' · '),
          'aria-label': [label(t, 'page', { n: page.number }), page.title, status, modified && t('showDraft')].filter(Boolean).join(' · '),
        }),
        page.fix ? h('span', { className: 'dppt-slide-check', role: 'status' }, status)
          : !page.approved && h('label', { className: 'dppt-slide-check' }, h('input', {
          type: 'checkbox', checked: selected, disabled, onChange: onToggle,
          'aria-label': t('selectPage') + ' ' + page.number,
        }), recheck ? status : t('selectPage')));
    }

    function RuleScope({ t, data, act, disabled, modified, wholeDeckNote }) {
      const rule = data.ruleChange;
      const [selected, setSelected] = useState(() => new Set(rule.suggested));
      const pages = data.deck.slides;
      const allSelected = pages.every(page => selected.has(page.id));
      const hasDraftConflict = selected.size > 0 && (wholeDeckNote || [...selected].some(id => modified.has(id)));
      function toggle(id) {
        setSelected(value => {
          const next = new Set(value);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
      }
      return h('section', { className: 'dppt-rules' },
        h('h4', null, t('ruleScope')), rule.reason && h('p', null, rule.reason),
        button(t(allSelected ? 'clearSelectedPages' : 'selectAllPages'),
          () => setSelected(new Set(allSelected ? [] : pages.map(page => page.id))), { disabled }),
        h('div', { className: 'dppt-rule-options' }, pages.map(page => h('label', { key: page.id },
          h('input', { type: 'checkbox', checked: selected.has(page.id), disabled, onChange: () => toggle(page.id) }),
          label(t, 'page', { n: page.number }) + ' ' + page.title))),
        hasDraftConflict && h('p', { className: 'dppt-muted' }, t('ruleDraftConflict')),
        h('div', { className: 'dppt-row' },
          button(t('useSelected'), () => act({ action: 'rule-scope', id: rule.id, pages: [...selected] }), { primary: true, disabled: disabled || !selected.size || hasDraftConflict }),
          button(t('applyLater'), () => act({ action: 'rule-scope', id: rule.id, pages: [] }), { disabled })));
    }

    function PptxDownload({ t, read, deck, plan, act, busy, report }) {
      const [job, setJob] = useState({ status: 'idle' });
      const [attempt, setAttempt] = useState(0);
      const [fetching, setFetching] = useState(false);
      const transfer = useRef(null);
      const { id: deckId, revision } = deck;
      useEffect(() => {
        const controller = new AbortController();
        let timer;
        async function poll() {
          try {
            const info = await read({ kind: 'pptx-status', deckId, revision }, controller.signal);
            if (controller.signal.aborted) return;
            setJob(info);
            if (info.status === 'running') timer = setTimeout(poll, 1000);
          } catch (error) {
            if (!controller.signal.aborted) setJob({ status: 'failed', message: error.message });
          }
        }
        poll();
        return () => {
          controller.abort();
          clearTimeout(timer);
          transfer.current?.abort();
        };
      }, [read, deckId, revision, attempt]);
      async function start(staticOnly = false) {
        await act({ action: 'export-pptx', deckId, revision, staticOnly });
        setAttempt(value => value + 1);
      }
      async function download() {
        const controller = new AbortController();
        transfer.current = controller;
        setFetching(true);
        try {
          const parts = [];
          for (let index = 0; index < job.count; index++) {
            const chunk = await read({ kind: 'pptx-chunk', id: job.id, deckId, revision, index }, controller.signal);
            if (controller.signal.aborted) return;
            parts.push(Uint8Array.from(atob(chunk.data), c => c.charCodeAt(0)));
          }
          const url = URL.createObjectURL(new Blob(parts, { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }));
          const link = document.createElement('a');
          link.download = job.name;
          link.href = url;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 30000);
        } catch (error) {
          if (!controller.signal.aborted) report(error.message || t('viewFailed'));
        } finally {
          if (!controller.signal.aborted) setFetching(false);
        }
      }
      const running = job.status === 'running';
      const done = job.status === 'done';
      const summary = job.summary;
      return h('div', { className: 'dppt-pptx' },
        h('div', { className: 'dppt-row' },
          done && button(t(fetching ? 'pptxStarting' : 'pptxDownload'), download, { disabled: fetching, primary: true, glyph: 'download' }),
          done && button(t('copy'), async () => {
            try { await navigator.clipboard.writeText(job.file); report(t('copied')); }
            catch { report(job.file); }
          }, { glyph: 'copy', title: job.file, className: 'dppt-quiet' }),
          running ? h('span', { role: 'status' }, job.progress
            ? label(t, 'pptxProgress', { done: job.progress.current, total: job.progress.total }) : t('pptxStarting'))
            : button(t(job.status === 'idle' ? 'pptxExport' : 'pptxAgain'), () => start(), { disabled: busy || fetching }),
          job.status === 'failed' && !job.staticOnly && button(t('pptxStaticRetry'), () => start(true), { disabled: busy })),
        job.staticOnly ? h('p', { className: 'dppt-muted' }, t('pptxStill'))
          : plan.extra > 0 && h('p', { className: 'dppt-muted' }, label(t, 'pptxBranches', { count: plan.extra })),
        !done && plan.staticPages.length > 0 && h('p', { className: 'dppt-muted' }, label(t, 'pptxStatic', { pages: plan.staticPages.join(', ') })),
        job.message && h('p', { role: 'alert' }, job.message),
        done && h('p', { role: 'status', className: 'dppt-muted' }, label(t, 'pptxSummary', {
          total: summary.total, text: summary.textBoxes, animations: summary.animations, buttons: summary.buttons,
        })),
        done && summary.warnings.length > 0 && h('details', null,
          h('summary', null, label(t, 'pptxWarnings', { count: summary.warnings.length })),
          summary.warnings.map(message => h('p', { key: message }, message))));
    }

    function FinalDownload({ t, read, file, report, deck, act, busy }) {
      const [download, setDownload] = useState(null);
      const [error, setError] = useState(false);
      useEffect(() => {
        const controller = new AbortController();
        let reference;
        setDownload(null);
        setError(false);
        read({ kind: 'final' }, controller.signal).then(({ name, html }) => {
          if (controller.signal.aborted) return;
          reference = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
          setDownload({ url: reference, name });
        }, () => { if (!controller.signal.aborted) setError(true); });
        return () => {
          controller.abort();
          if (reference) URL.revokeObjectURL(reference);
        };
      }, [read, file.path]);
      return h('section', { className: 'dppt-export' },
        h('div', { className: 'dppt-row' },
          download && h('a', { className: 'dppt-button dppt-primary', href: download.url, download: download.name }, icon('download'), t('download')),
          button(h('span', { className: 'dppt-copy-label' }, t('copy')), async () => {
            try { await navigator.clipboard.writeText(file.path); report(t('copied')); }
            catch { report(file.path); }
          }, { className: 'dppt-quiet', glyph: 'copy', title: t('copy'), 'aria-label': t('copy') }),
          download && h('code', { title: file.path }, download.name)),
        error && h('p', { className: 'dppt-muted', role: 'status' }, t('viewFailed')),
        file.pptx && h(PptxDownload, { t, read, deck, plan: file.pptx, act, busy, report }));
    }

    function LiveSlide({ t, html, title, frame, ready, onReady, retry }) {
      const stage = useRef(null);
      const notify = useRef(onReady);
      notify.current = onReady;
      const [url, setUrl] = useState(null);
      const [scale, setScale] = useState(1);
      const [failed, setFailed] = useState(false);
      useEffect(() => {
        const source = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
        setUrl(source);
        return () => URL.revokeObjectURL(source);
      }, [html]);
      useEffect(() => {
        const surface = stage.current;
        const update = () => setScale(surface.clientWidth / WIDTH);
        const observer = new ResizeObserver(update);
        update();
        observer.observe(surface);
        return () => observer.disconnect();
      }, []);
      useEffect(() => {
        const listen = event => {
          if (event.source === frame.current?.contentWindow && event.origin === 'null'
            && event.data?.type === 'dsh-ppt-preview-ready') notify.current();
        };
        window.addEventListener('message', listen);
        return () => window.removeEventListener('message', listen);
      }, [frame]);
      useEffect(() => {
        if (!url || ready) return;
        const timer = setTimeout(() => setFailed(true), 7000);
        return () => clearTimeout(timer);
      }, [url, ready]);
      return h(React.Fragment, null,
        h('div', { className: 'dppt-live-slide', ref: stage, 'aria-busy': !ready && !failed },
          url && h('iframe', {
            ref: frame, title, src: url, width: WIDTH, height: HEIGHT, sandbox: 'allow-scripts', className: 'dppt-live-frame',
            style: { transform: 'scale(' + scale + ')' }, key: url,
          })),
        !ready && failed && h('div', { className: 'dppt-row dppt-player-error' },
          h('span', { className: 'dppt-muted', role: 'status' }, t('viewFailed')), button(t('retry'), retry)));
    }

    function Review({ t, data, read, assets, sessionId, local, writeDrawing, writeNote, act, perform, commit, busy, report }) {
      const deck = data.deck;
      const slides = deck?.slides ?? [];
      const pending = slides.filter(slide => !slide.approved);
      const approved = slides.filter(slide => slide.approved);
      const [pageId, setPageId] = useState(null);
      const [editor, setEditor] = useState(null);
      const [ready, setReady] = useState(null);
      const [capturing, setCapturing] = useState(false);
      const frame = useRef(null);
      const slideRail = useRef(null);
      const [selected, setSelected] = useState(() => new Set());
      const page = slides.find(item => item.id === pageId) ?? pending[0] ?? approved[0];
      const overlayKey = page && drawingKey(page, 'overlay');
      const mode = editor && editor.key === overlayKey ? editor.mode : page?.interactive ? 'play' : 'overlay';
      const cover = useView(read, 'slide', page?.id, page?.revision,
        Boolean(deck?.published && !data.reviewRound && (page?.interactive || mode === 'overlay')));
      useEffect(() => {
        const rail = slideRail.current;
        const active = rail?.querySelector('[aria-pressed="true"]');
        if (!active) return;
        const tile = active.getBoundingClientRect();
        const view = rail.getBoundingClientRect();
        const top = tile.top < view.top ? tile.top - view.top : Math.max(0, tile.bottom - view.bottom);
        const left = tile.left < view.left ? tile.left - view.left : Math.max(0, tile.right - view.right);
        if (top || left) rail.scrollBy({ top, left });
      }, [page?.id, data.revision]);
      if (!page || (!deck.published && !data.reviewRound)) return h('p', { className: 'dppt-muted' }, t('emptySlides'));
      const key = drawingKey(page, mode);
      const hasMarks = hasPicture(local.drawings[overlayKey]);
      const frameReady = Boolean(cover.key && ready === cover.key);
      const canCapture = !page.interactive || hasMarks || mode === 'overlay' || mode === 'play' && frameReady;
      const revised = Boolean(data.reviewRound);
      const blocked = revised || busy;
      const entries = slides.flatMap(page => ['overlay', 'board'].map(mode => ({
        page, mode, key: drawingKey(page, mode), drawing: local.drawings[drawingKey(page, mode)],
      }))).filter(item => dirty(item.drawing));
      const modified = new Set(entries.map(item => item.page.id));
      const fixing = slides.some(item => item.fix);
      const selectable = pending.filter(item => !item.fix && !modified.has(item.id));
      const toApprove = selectable.filter(item => selected.has(selectionKey(item)));
      const allSelected = selectable.length > 0 && toApprove.length === selectable.length;
      const deckFeedback = Boolean(local.note.trim());

      function approve(pages) {
        return perform(async () => {
          await act({ action: 'approve-pages', pages: pages.map(({ id, revision }) => ({ id, revision })) }, true);
          const passed = new Set(pages.map(item => item.id));
          setSelected(current => {
            const next = new Set(current);
            for (const item of pages) next.delete(selectionKey(item));
            return next;
          });
          if (!passed.has(page.id)) return;
          const remaining = pending.filter(item => !passed.has(item.id) && !item.fix);
          const next = remaining.find(item => item.number > page.number) ?? remaining[0];
          setPageId(next?.id ?? page.id);
          if (next) {
            setEditor(null);
            setReady(null);
          }
        });
      }

      function play() {
        if (mode !== 'play') {
          setReady(null);
          setEditor(null);
        }
      }

      function annotate() {
        if (mode === 'overlay') return;
        if (!page.interactive) {
          setEditor({ key: overlayKey, mode: 'overlay' });
          return;
        }
        return perform(async () => {
          setCapturing(true);
          try {
            const saved = hasMarks ? await frameDraft(sessionId, overlayKey) : null;
            if (!saved && !frame.current) {
              play();
              throw new Error(label(t, 'captureMissing', { n: page.number }));
            }
            const image = saved || await captureFrame(frame.current, t);
            if (!saved) await frameDraft(sessionId, overlayKey, image);
            setEditor({ key: overlayKey, mode: 'overlay', image });
          } finally {
            setCapturing(false);
          }
        });
      }

      async function submit(scope) {
        const single = scope === 'page';
        const submitted = single ? entries.filter(item => item.page.id === page.id) : entries;
        const ids = [];
        const notes = [];
        for (const item of submitted) {
          const textOnly = !hasPicture(item.drawing);
          if (single && textOnly) {
            notes.push(item.drawing.note.trim());
            continue;
          }
          const loadSource = item.mode !== 'overlay' || textOnly ? null : async () => {
            const source = item.page.interactive ? await frameDraft(sessionId, item.key)
              : svgUrl((await read({ kind: 'slide', id: item.page.id, revision: item.page.revision })).svg);
            if (!source) throw new Error(label(t, 'captureMissing', { n: item.page.number }));
            return source;
          };
          ids.push((await commit(item.drawing, textOnly ? 'board' : item.mode, item.page, loadSource, item.key)).sketchId);
        }
        const target = single ? { scope, pageId: page.id, pageRevision: page.revision, note: notes.join('\n') }
          : { deckRevision: deck.revision, note: local.note };
        await act({ action: 'submit-review', ...target, sketchIds: ids }, true);
        for (const item of submitted) writeDrawing(item.key, null);
        if (single) {
          setPageId(page.id);
          setSelected(current => new Set([...current].filter(key => key !== selectionKey(page))));
          setEditor(null);
        } else writeNote('');
        await Promise.allSettled(submitted.filter(item => item.page.interactive && item.mode === 'overlay' && hasPicture(item.drawing))
          .map(item => frameDraft(sessionId, item.key, null)));
      }

      const overlay = local.drawings[overlayKey] ?? newDrawing();
      const pageNote = h('label', { className: 'dppt-field' }, t('pageNote'),
        h('textarea', {
          rows: 2, maxLength: 2000, value: overlay.note, disabled: busy, placeholder: t('notePlaceholder'),
          onChange: event => writeDrawing(overlayKey, { ...overlay, note: event.target.value }),
        }));
      const deckNote = h('label', { className: 'dppt-field' }, t('deckNote'),
        h('textarea', {
          rows: 2, maxLength: 2500, value: local.note, disabled: busy, placeholder: t('deckNotePlaceholder'),
          onChange: event => writeNote(event.target.value),
        }),
        deckFeedback && h('span', { className: 'dppt-field-hint' }, t('deckNoteScope')));

      const pendingPage = h(React.Fragment, null,
        h('div', { className: 'dppt-row' },
          h('span', { className: 'dppt-muted', role: 'status' }, t(cover.error ? 'viewFailed' : 'overlayLoading')),
          cover.error && button(t('retry'), cover.retry)),
        pageNote, deckNote);
      let pageView;
      if (revised) pageView = h('p', { className: 'dppt-muted', role: 'status' }, t('roundInProgress'));
      else if (mode === 'play') {
        pageView = cover.value?.html ? h('div', { className: 'dppt-editor-grid' },
          h('div', { className: 'dppt-sheet' }, h(LiveSlide, {
            key: cover.key, t, html: cover.value.html, title: page.title || label(t, 'page', { n: page.number }), frame, ready: frameReady,
            onReady: () => setReady(cover.key), retry: cover.retry,
          })), h('div', { className: 'dppt-editor-notes' }, pageNote, deckNote)) : pendingPage;
      } else if (mode === 'overlay' && !page.interactive && !cover.value?.svg) pageView = pendingPage;
      else {
        const source = mode === 'overlay' ? page.interactive ? editor.image : svgUrl(cover.value.svg) : undefined;
        pageView = h(Sketchpad, {
          key, t, read, source, drawing: local.drawings[key] ?? newDrawing(),
          onChange: drawing => writeDrawing(key, drawing), assets, limits: data.limits,
          disabled: busy, noteLabel: t('pageNote'), extraNotes: deckNote,
        });
      }

      return h(React.Fragment, null,
        data.ruleChange && h(RuleScope, { key: data.ruleChange.id, t, data, act, disabled: blocked || fixing, modified, wholeDeckNote: deckFeedback }),
        h('div', { className: 'dppt-review' },
          h('div', { className: 'dppt-slides', ref: slideRail, role: 'group', 'aria-label': t('reviewPages') }, [...pending, ...approved].map(item => h(SlideTile, {
            key: item.id, t, read, page: item, active: item.id === page.id, selected: selected.has(selectionKey(item)),
            liveFrame: item.id === page.id && mode === 'play' && frameReady ? frame : null,
            modified: modified.has(item.id), disabled: blocked || item.approved || Boolean(item.fix) || modified.has(item.id),
            onSelect: () => {
              if (!busy && item.id !== page.id) { setPageId(item.id); setEditor(null); setReady(null); }
            },
            onToggle: () => setSelected(current => {
              const next = new Set(current);
              const key = selectionKey(item);
              if (next.has(key)) next.delete(key);
              else next.add(key);
              return next;
            }),
          }))),
          h('div', { className: 'dppt-review-main' },
            h('div', { className: 'dppt-review-head' },
              revised ? h('strong', { title: deck.title }, deck.title) : h('div', { className: 'dppt-modes', role: 'group', 'aria-label': t('review') },
                page.interactive && button(t('playPage'), play, { glyph: 'play', 'aria-pressed': mode === 'play', disabled: busy }),
                button(t(page.interactive ? capturing ? 'capturingPage' : hasMarks ? 'continueAnnotation' : 'capturePage' : 'overlay'), annotate, {
                  glyph: 'pen', 'aria-pressed': mode === 'overlay',
                  disabled: busy || !canCapture,
                }),
                button(t('redraw'), () => { setReady(null); setEditor({ key: overlayKey, mode: 'board' }); }, {
                  glyph: 'board', 'aria-pressed': mode === 'board', disabled: busy,
                })),
              h('span', { className: pending.length === 0 ? 'dppt-complete' : 'dppt-muted', title: deck.title },
                label(t, deck.slideCount < slides.length ? 'doneSplitSlides' : 'doneSlides',
                  { pages: deck.slideCount, done: approved.length, total: slides.length }))),
            page.fix && h('div', { className: 'dppt-row', role: 'status' },
              t('fix_' + page.fix.status), page.fix.more && t('fixMore'),
              page.fix.status === 'failed' && h(React.Fragment, null,
                button(t('fixRetry'), () => act({ action: 'retry-page-fix', id: page.fix.id }), { disabled: busy }),
                button(t('fixDiscard'), () => act({ action: 'discard-page-fix', id: page.fix.id }), { disabled: busy }))),
            pageView)),
        (!revised || data.final) && h('div', { className: 'dppt-actions' },
          data.final && h(FinalDownload, { key: deck.revision, t, read, file: data.final, report, deck, act, busy }),
          !revised && h('div', { className: 'dppt-row dppt-review-actions' },
            pending.length > 0 && h(React.Fragment, null,
              button(t('approvePage'), () => approve([page]), {
                disabled: blocked || page.approved || Boolean(page.fix) || modified.has(page.id) || page.interactive && !frameReady && mode !== 'overlay',
              }),
              button(t(allSelected ? 'clearSelectedPages' : 'selectAllPending'),
                () => setSelected(new Set(allSelected ? [] : selectable.map(selectionKey))),
                { disabled: blocked || selectable.length === 0, title: pending.length > selectable.length ? t('selectAllPendingHint') : undefined }),
              button(t('approveSelected'), () => approve(toApprove), { disabled: blocked || toApprove.length === 0 })),
            button(label(t, deckFeedback ? 'submitDeckFeedback' : 'submitAnnotated', { n: deckFeedback ? slides.length : modified.size }),
              () => perform(() => submit()), { disabled: blocked || fixing || (entries.length === 0 && !deckFeedback),
                title: fixing ? t('fixBatchWait') : undefined }),
            button(t('fixPage'), () => perform(() => submit('page')), {
              primary: true, disabled: blocked || Boolean(data.ruleChange) || page.fix?.status === 'failed' || !modified.has(page.id),
              title: modified.has(page.id) ? undefined : t('fixHint'),
            }))));
    }

    function ResearchCard({ t, research, read }) {
      const run = research?.runs.at(-1);
      const [open, setOpen] = useState(false);
      const report = useView(read, 'research-report', run?.id, run?.cases, open && Boolean(run?.reportPath));
      if (!run) return null;
      const text = run.status === 'running' ? t('researchSearching')
        : run.reportPath ? label(t, run.status === 'done' ? 'researchFound' : 'researchPartial', { n: run.cases })
          : t(run.status === 'interrupted' ? 'researchInterrupted' : 'researchEmpty');
      return h('div', { className: 'dppt-research', 'data-status': run.status },
        h('div', { className: 'dppt-row' },
          icon('search'),
          h('span', { role: 'status' }, text),
          run.noDownload && h('span', { className: 'dppt-muted' }, t('researchNoDownload')),
          run.reportPath && button(t(open ? 'researchClose' : 'researchOpen'), () => setOpen(value => !value),
            { className: 'dppt-quiet', 'aria-expanded': open })),
        open && run.reportPath && (report.value
          ? h(React.Fragment, null,
            h('pre', { className: 'dppt-material-prompt dppt-research-report' }, report.value.markdown),
            h('code', { className: 'dppt-research-path' }, report.value.path))
          : h('div', { className: 'dppt-row' },
            h('span', { className: 'dppt-muted', role: 'status' }, t(report.error ? 'viewFailed' : 'loading')),
            report.error && button(t('retry'), report.retry))));
    }

    function Panel({ t, sessionId, revision, useInput, inputActions, readView, runCommand }) {
      const canWake = useInput(emptyDraft);
      const wakeRef = useRef(canWake);
      wakeRef.current = canWake;
      const mounted = useRef(true);
      const actionPending = useRef(false);
      const [data, setData] = useState(null);
      const [local, setLocal] = useState(() => readLocal(sessionId));
      const [tab, setTab] = useState(null);
      const [fullscreen, setFullscreen] = useState(false);
      const [fullscreenError, setFullscreenError] = useState('');
      const dock = useRef(null);
      const panelId = useId();
      const tabButtons = useRef({});
      const [notice, setNotice] = useState('');
      const [error, setError] = useState('');
      const [viewError, setViewError] = useState('');
      const [pendingText, setPendingText] = useState(() => readLocal(sessionId).pendingText ?? '');
      const [busy, setBusy] = useState(false);
      const [resync, setResync] = useState(0);
      const committed = useRef(new Map());
      const [boardSent, setBoardSent] = useState(null);
      const read = useCallback((value, signal) => readView(sessionId, value, signal), [readView, sessionId]);

      useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
      }, []);
      useEffect(() => {
        const element = dock.current;
        const onFullscreenChange = () => setFullscreen(element.ownerDocument.fullscreenElement === element);
        element.addEventListener('fullscreenchange', onFullscreenChange);
        return () => element.removeEventListener('fullscreenchange', onFullscreenChange);
      }, []);
      useEffect(() => {
        const controller = new AbortController();
        const timer = setTimeout(() => {
          read({ kind: 'snapshot' }, controller.signal).then(snapshot => {
            if (controller.signal.aborted) return;
            setViewError('');
            setData(current => !current || snapshot.revision >= current.revision ? snapshot : current);
          }, reason => {
            if (!controller.signal.aborted) setViewError(reason.message);
          });
        }, 100);
        return () => { clearTimeout(timer); controller.abort(); };
      }, [read, revision, resync]);
      // Child progress is saved before its completion notice reaches the root session.
      const working = data?.research?.runs.at(-1)?.status === 'running'
        || data?.deck?.slides.some(page => page.fix && page.fix.status !== 'failed');
      useEffect(() => {
        if (!working) return;
        const timer = setInterval(() => setResync(value => value + 1), 5000);
        return () => clearInterval(timer);
      }, [working]);
      useEffect(() => {
        try { localStorage.setItem('dsh-ppt:v1:' + sessionId, JSON.stringify({ ...local, pendingText })); }
        catch { setError(t('draftStorage')); }
      }, [sessionId, local, pendingText, t]);

      useEffect(() => {
        if (notice !== t('saved') && notice !== t('copied')) return;
        const timer = setTimeout(() => setNotice(''), 2800);
        return () => clearTimeout(timer);
      }, [notice, t]);

      async function toggleFullscreen() {
        const element = dock.current;
        if (!element) return;
        const document = element.ownerDocument;
        setFullscreenError('');
        try {
          if (document.fullscreenElement === element) await document.exitFullscreen();
          else await element.requestFullscreen();
        } catch {
          if (mounted.current) setFullscreenError(t('fullscreenFailed'));
        }
      }

      function writeDrawing(key, drawing) {
        if (!drawing) committed.current.delete(key);
        setLocal(value => {
          const drawings = { ...value.drawings };
          if (drawing) drawings[key] = drawing;
          else delete drawings[key];
          return { ...value, drawings };
        });
      }

      function writeNote(note) {
        setLocal(value => ({ ...value, note }));
      }

      function wake(message) {
        if (!wakeRef.current || !inputActions?.setDraft || !inputActions?.submit) {
          setPendingText(message);
          setNotice(t('waitingDraft'));
          return;
        }
        wakeRef.current = false;
        inputActions.setDraft(message);
        inputActions.submit();
        setPendingText('');
      }

      async function perform(task) {
        if (actionPending.current) return;
        actionPending.current = true;
        setBusy(true);
        setError('');
        setNotice('');
        try {
          await task();
        } catch (reason) {
          if (mounted.current) setError(reason?.message || t('viewFailed'));
        } finally {
          actionPending.current = false;
          if (mounted.current) {
            setBusy(false);
            setResync(value => value + 1);
          }
        }
      }

      async function command(name, request, attachments = []) {
        const result = await runCommand(sessionId, '/' + name + ' ' + JSON.stringify(request), attachments);
        if (!result.ok) throw new Error(result.error?.message || t('viewFailed'));
        const outcome = result.value?.result;
        if (outcome?.kind !== 'success' || typeof outcome.text !== 'string') throw new Error(outcome?.text || t('viewFailed'));
        return JSON.parse(outcome.text);
      }

      function act(request, nested = false) {
        const action = async () => {
          const result = await command('ppt-action', request);
          if (request.action !== 'export-pptx') setNotice(t('saved'));
          if (result.wake && mounted.current) wake(result.wake);
          return result;
        };
        return nested ? action() : perform(action);
      }

      async function commit(drawing, mode, page, loadSource, key) {
        const sketch = {
          version: 1, strokes: drawing.strokes,
          regions: drawing.regions.filter(region => region.note.trim()), note: drawing.note,
        };
        // Retrying a failed review submission reuses the sketches the host already saved.
        const fingerprint = JSON.stringify([mode, page?.id ?? null, page?.revision ?? null, sketch]);
        const saved = key && committed.current.get(key);
        if (saved?.fingerprint === fingerprint) return { sketchId: saved.sketchId };
        const sketchId = ident('sk');
        const request = {
          client: 'canvas-v1', sketchId,
          pageId: page?.id ?? null, pageRevision: page?.revision ?? null, mode, sketch,
        };
        if (sketch.strokes.length > data.limits.maxStrokes) {
          throw new Error(label(t, 'tooMany', { n: sketch.strokes.length, max: data.limits.maxStrokes }));
        }
        if (new TextEncoder().encode(JSON.stringify(request)).length > data.limits.maxSketchBytes) throw new Error(t('tooLarge'));
        const image = await imageAttachment(t, read, loadSource ? await loadSource() : null, sketch, sketchId);
        const result = await command('ppt-sketch-commit', request, [image]);
        if (key) committed.current.set(key, { fingerprint, sketchId: result.sketchId });
        return result;
      }

      const assets = data?.assets.filter(asset => asset.status === 'approved') ?? [];
      const pendingAssets = data?.assets.filter(asset => asset.status === 'pending' || asset.status === 'revise').length ?? 0;
      const pendingQuestions = data?.assets.filter(asset => asset.question).length ?? 0;
      const needsAction = {
        materials: data?.stage === 'materials' && data.materials.length > 0,
        brief: data?.brief?.status === 'pending',
        assets: pendingQuestions > 0 || data?.assets.some(asset => asset.status === 'pending'),
        materialLibrary: Boolean(data?.materialDraft),
        review: data?.stage === 'review' || data?.stage === 'rules',
        board: Boolean(data?.boardRequest),
      };
      const boardKey = drawingKey(null, 'board');
      const board = local.drawings[boardKey] ?? newDrawing();
      const props = { t, data, busy, act };
      const views = {
        materials: () => h(Materials, props),
        brief: () => h(Brief, { ...props, key: data.brief?.id }),
        assets: () => h(Assets, { ...props, read }),
        materialLibrary: () => h(MaterialLibrary, { t, read, busy, act, refresh: resync + '/' + (data?.materialDraft?.id ?? '') }),
        review: () => h(Review, { ...props, read, assets, sessionId, local, writeDrawing, writeNote, perform, commit, report: setNotice }),
        skills: () => h(React.Fragment, null,
          h('p', { className: 'dppt-muted' }, t('createSkillHint')),
          (data.skills ?? []).map(skill => h(DesignSkill, { t, skill, busy, act, read, key: skill.id }))),
        board: () => h(React.Fragment, null,
          data.boardRequest && h('p', { className: 'dppt-board-request', role: 'status' }, data.boardRequest.note),
          h(Sketchpad, { t, read, drawing: board, onChange: next => writeDrawing(boardKey, next), assets,
            limits: data.limits, disabled: busy, noteLabel: t('sketchNote') }),
          h('div', { className: 'dppt-actions' },
            button(t(boardSent === JSON.stringify(board) ? 'boardSent' : 'submitBoard'), () => perform(async () => {
              const result = await commit(board, 'board', null, null);
              setBoardSent(JSON.stringify(board));
              setNotice(t('saved'));
              wake('我已提交课件草图（' + result.sketchId + '）。请读取图片和备注，有不清楚的地方先问我。');
            }), { primary: true, disabled: busy || !dirty(board) || boardSent === JSON.stringify(board) }))),
      };

      const tabs = ['materials', 'brief', 'assets', 'materialLibrary', 'review', 'board', 'skills'];
      const fullscreenAction = fullscreen ? 'exitFullscreen' : 'fullscreen';
      return h('section', { className: 'dppt', ref: dock, 'aria-label': 'PPT' },
        h('style', null, STYLES),
        h('div', { className: 'dppt-bar' },
          h('div', { className: 'dppt-tabs', role: 'group', 'aria-label': t('toolsNav') }, tabs.map(key => {
            const count = { assets: pendingAssets, materials: data?.materials.length, materialLibrary: data?.materialDraft ? 1 : 0 }[key];
            return button(h(React.Fragment, null,
              h('span', { className: 'dppt-tab-label' }, t(key)),
              Boolean(count) && h('span', { className: 'dppt-tab-count' }, count)),
            () => setTab(value => !fullscreen && value === key ? null : key), {
              key, glyph: key, 'aria-controls': panelId, 'aria-expanded': tab === key,
              'data-action-needed': needsAction[key] ? 'true' : undefined,
              'aria-label': t(key) + (count ? ' ' + count : '') + (needsAction[key] ? ' · ' + t('needsAction') : ''),
              title: t(key),
              ref: element => { tabButtons.current[key] = element; },
            });
          })),
          h('div', { className: 'dppt-bar-end' },
            h('span', { className: 'dppt-stage', 'data-stage': data?.stage, title: data ? t('phase_' + data.stage) : t('loading') },
              data ? t('phase_' + data.stage) : t('loading')),
            tab && button(h('span', { className: 'dppt-fullscreen-label' }, t(fullscreenAction)), toggleFullscreen, {
              className: 'dppt-fullscreen-toggle', glyph: fullscreenAction, title: t(fullscreenAction),
              'aria-label': t(fullscreenAction),
            }),
            tab && !fullscreen && toolButton(t, 'collapseTools', () => {
              tabButtons.current[tab]?.focus();
              setTab(null);
            }, { glyph: 'collapse', 'aria-controls': panelId }))),
        pendingQuestions > 0 && tab !== 'assets' && h('div', { className: 'dppt-feedback', role: 'status' },
          button(label(t, 'assetQuestions', { n: pendingQuestions }), () => setTab('assets'))),
        h(ResearchCard, { t, research: data?.research, read }),
        (error || viewError || fullscreenError || notice || pendingText) && h('div', { className: 'dppt-feedback' },
          (error || viewError) && h('div', { className: 'dppt-error', role: 'alert' },
            error || viewError, viewError && button(t('retry'), () => setResync(value => value + 1))),
          fullscreenError && h('div', { className: 'dppt-error', role: 'alert' }, fullscreenError),
          (notice || pendingText) && h('span', { className: 'dppt-notice', role: 'status' }, notice || t('waitingDraft')),
          pendingText && button(t('continue'), () => wake(pendingText), { disabled: !canWake, primary: true })),
        h('div', { id: panelId, hidden: !tab, className: 'dppt-workspace', role: 'region', 'aria-label': tab ? t(tab) : undefined },
          tab && h('div', { key: tab, className: 'dppt-panel' }, data || tab === 'materialLibrary'
            ? views[tab]()
            : h('p', { className: 'dppt-muted' }, t(viewError ? 'viewFailed' : 'loading')))));
    }

    const STYLES = `
      .dppt {
        --dppt-accent: var(--dsw-alias-brand-primary-new-colorprimary-new-color);
        --dppt-selected: color-mix(in srgb, var(--dppt-accent) 12%, transparent);
        --dppt-selected-ink: color-mix(in srgb, var(--dppt-accent) 76%, var(--dsw-alias-label-primary));
        --dppt-success: color-mix(in srgb, var(--dsw-alias-state-success-primary) 60%, var(--dsw-alias-label-primary));
        --dppt-tint: var(--dsw-alias-interactive-bg-hover);
        --dppt-edge: var(--dsw-alias-border-l2);
        --dppt-panel-height: clamp(156px, 31dvh, 316px);
        --dppt-sheet-width: calc(max(104px, var(--dppt-panel-height) - 83px) * 16 / 9);
        box-sizing: border-box;
        flex: none;
        container-type: inline-size;
        width: calc(100% - 2 * var(--dsh-composer-side-clearance, 16px));
        max-width: var(--dsh-composer-card-max-width, 712px);
        min-width: 0;
        margin-inline: auto;
        border: 1px solid var(--dppt-edge);
        border-radius: 11px;
        background: var(--dsw-alias-card-fill);
        color: var(--dsw-alias-label-primary);
        font: inherit;
        font-size: 12px;
        line-height: 1.45;
      }
      .dppt *, .dppt *::before, .dppt *::after { box-sizing: border-box; }
      .dppt h3, .dppt h4 { margin: 0 0 6px; font-weight: 600; }
      .dppt h3 { font-size: 14px; }
      .dppt h4 { font-size: inherit; }
      .dppt p { margin: 0 0 8px; }
      .dppt .dppt-muted, .dppt .dppt-notice, .dppt .dppt-rules-hint { color: var(--dsw-alias-label-secondary); }
      .dppt .dppt-icon { display: block; flex: none; width: 15px; height: 15px; }
      .dppt .dppt-row { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; }
      .dppt .dppt-button {
        display: inline-flex;
        justify-content: center;
        align-items: center;
        gap: 5px;
        min-height: 27px;
        padding: 3px 8px;
        background: transparent;
        border: 1px solid var(--dppt-edge);
        border-radius: 6px;
        color: inherit;
        text-decoration: none;
        font: inherit;
        cursor: pointer;
      }
      .dppt .dppt-button:hover:not(:disabled) { background: var(--dppt-tint); }
      .dppt .dppt-button[aria-pressed="true"], .dppt .dppt-tabs .dppt-button[aria-expanded="true"] {
        border-color: transparent;
        background: var(--dppt-selected);
        color: var(--dppt-selected-ink);
      }
      .dppt .dppt-primary {
        background: var(--dsw-alias-button-primary-fill);
        border-color: transparent;
        color: var(--dsw-alias-label-primary-foreground);
      }
      .dppt .dppt-primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
      .dppt .dppt-button[data-action-needed="true"] {
        box-shadow: inset 0 0 0 1px var(--dppt-accent), 0 0 0 1px var(--dppt-accent);
      }
      .dppt .dppt-button:disabled { opacity: .42; cursor: default; }
      .dppt .dppt-button:focus-visible, .dppt input:focus-visible, .dppt textarea:focus-visible, .dppt select:focus-visible {
        outline: 2px solid var(--dppt-accent);
        outline-offset: 1px;
      }
      .dppt .dppt-icon-button, .dppt .dppt-swatch-button {
        width: 26px;
        min-height: 26px;
        padding: 0;
        border-color: transparent;
      }
      .dppt .dppt-quiet { border-color: transparent; color: var(--dsw-alias-label-secondary); }

      .dppt .dppt-bar { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 3px 5px; }
      .dppt .dppt-tabs, .dppt .dppt-bar-end { display: flex; align-items: center; gap: 2px; min-width: 0; }
      .dppt .dppt-tabs { overflow: auto hidden; scrollbar-width: none; padding: 2px; margin: -2px; }
      .dppt .dppt-tabs .dppt-button { flex: none; white-space: nowrap; border-color: transparent; font-weight: 550; }
      .dppt .dppt-tabs .dppt-button:not([aria-expanded="true"]), .dppt .dppt-bar-end {
        color: var(--dsw-alias-label-secondary);
      }
      .dppt .dppt-tab-count {
        min-width: 16px;
        padding-inline: 3px;
        border-radius: 4px;
        background: var(--dppt-tint);
        text-align: center;
        font-size: 10px;
        font-variant-numeric: tabular-nums;
      }
      .dppt .dppt-stage {
        margin-inline: 3px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 11px;
      }
      .dppt .dppt-stage::before {
        display: inline-block;
        width: 5px;
        height: 5px;
        margin-inline-end: 5px;
        vertical-align: 2px;
        border-radius: 50%;
        background: var(--dppt-accent);
        content: "";
      }
      .dppt .dppt-stage[data-stage="final"]::before { background: var(--dppt-success); }
      .dppt .dppt-bar-end .dppt-icon-button { flex: none; }
      .dppt .dppt-fullscreen-toggle { flex: none; white-space: nowrap; }
      .dppt .dppt-feedback {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 8px;
        padding: 3px 9px 6px;
        overflow-wrap: anywhere;
      }
      .dppt .dppt-error { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; width: 100%; }
      .dppt .dppt-error, .dppt .dppt-editor-error { color: var(--dsw-alias-state-error-primary); }
      .dppt .dppt-board-request { border-inline-start: 2px solid var(--dppt-accent); padding-inline-start: 8px; white-space: pre-wrap; }
      .dppt .dppt-research { padding: 0 9px 5px; overflow-wrap: anywhere; color: var(--dsw-alias-label-secondary); }
      .dppt .dppt-research .dppt-icon { width: 13px; height: 13px; }
      .dppt .dppt-research[data-status="done"] .dppt-icon { color: var(--dppt-success); }
      .dppt .dppt-research .dppt-quiet { min-height: 22px; padding-block: 1px; color: var(--dppt-selected-ink); }
      .dppt .dppt-research-report { margin: 5px 0 3px; white-space: pre-wrap; font: inherit; color: var(--dsw-alias-label-primary); }
      .dppt .dppt-research-path { display: block; font-size: 10px; }

      .dppt .dppt-panel {
        max-height: var(--dppt-panel-height);
        overflow: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
        scrollbar-gutter: stable;
        padding: 8px 9px;
        border-top: 1px solid var(--dppt-edge);
        border-radius: 0 0 10px 10px;
      }
      .dppt .dppt-list { padding-inline-start: 17px; margin: 6px 0 10px; overflow-wrap: anywhere; }
      .dppt .dppt-material-list { display: grid; gap: 4px; margin: 0 0 8px; padding: 0; list-style: none; }
      .dppt .dppt-material-list li {
        display: flex; align-items: center; gap: 7px; overflow-wrap: anywhere; padding: 5px 7px;
        background: var(--dppt-tint); border-radius: 5px;
      }
      .dppt .dppt-material-list .dppt-icon { color: var(--dsw-alias-label-secondary); }
      .dppt .dppt-brief { display: grid; grid-template-columns: minmax(58px, max-content) minmax(0, 1fr); gap: 6px 10px; margin: 6px 0 10px; }
      .dppt .dppt-brief dt { color: var(--dsw-alias-label-secondary); }
      .dppt .dppt-brief dd { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
      .dppt .dppt-skill { padding: 10px; border: 1px solid var(--dppt-edge); border-radius: 8px; }
      .dppt .dppt-skill-header { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 4px 12px; }
      .dppt .dppt-skill-toggle { display: flex; align-items: center; gap: 6px; min-height: 24px; }
      .dppt .dppt-skill details { margin-top: 5px; border-top: 1px solid var(--dppt-edge); padding-top: 6px; }
      .dppt .dppt-skill summary { width: fit-content; cursor: pointer; color: var(--dppt-selected-ink); }
      .dppt .dppt-skill-source { color: var(--dppt-selected-ink); text-decoration: underline; }
      .dppt .dppt-skill summary:focus-visible { outline: 2px solid var(--dppt-accent); outline-offset: 2px; }
      .dppt .dppt-skill-content { margin: 7px 0 0; font: inherit; white-space: pre-wrap; overflow-wrap: anywhere; }
      .dppt .dppt-material-card { overflow-wrap: anywhere; }
      .dppt .dppt-material-card[data-draft="true"] { border-color: var(--dppt-accent); }
      .dppt .dppt-material-review { font-weight: 600; color: var(--dppt-selected-ink); }
      .dppt .dppt-material-summary { flex: 1 1 230px; min-width: 0; }
      .dppt .dppt-material-detail { margin-block: 8px; }
      .dppt .dppt-material-detail h4 { margin-top: 10px; }
      .dppt .dppt-material-prompt, .dppt .dppt-material-code {
        max-height: 230px; overflow: auto; padding: 8px; border-radius: 6px; background: var(--dppt-tint);
      }
      .dppt .dppt-material-code { margin: 5px 0 0; white-space: pre-wrap; font-size: 12px; }
      .dppt .dppt-dependency-list { margin-block: 4px; padding-inline-start: 18px; }
      .dppt .dppt-material-actions { margin-top: 10px; }
      .dppt .dppt-field { display: grid; gap: 3px; min-width: 0; margin: 6px 0; font-weight: 550; }
      .dppt .dppt-field-hint { color: var(--dsw-alias-label-secondary); font-weight: 400; }
      .dppt textarea, .dppt input:not([type="checkbox"]), .dppt select {
        min-width: 0;
        padding: 4px 7px;
        border: 1px solid var(--dppt-edge);
        border-radius: 6px;
        color: var(--dsw-alias-label-primary);
        background: var(--dppt-tint);
        font: inherit;
        font-weight: 400;
      }
      .dppt select option { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-card-fill); }
      .dppt textarea { width: 100%; min-height: 36px; resize: vertical; }
      .dppt input[type="checkbox"] { width: 13px; height: 13px; margin: 0; accent-color: var(--dppt-accent); }

      .dppt .dppt-assets { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 192px), 1fr)); gap: 8px; margin-bottom: 8px; }
      .dppt .dppt-asset { min-width: 0; padding: 6px; border: 1px solid var(--dppt-edge); border-radius: 8px; }
      .dppt .dppt-asset[data-question="true"] { grid-column: 1 / -1; border-color: var(--dppt-accent); }
      .dppt .dppt-asset-feedback { overflow-wrap: anywhere; margin-top: 6px; }
      .dppt .dppt-asset-question { display: grid; gap: 4px; }
      .dppt .dppt-asset-question .dppt-button { justify-content: flex-start; text-align: start; white-space: normal; }
      .dppt .dppt-asset-preview { display: grid; place-items: center; min-height: 86px; border-radius: 5px; background: var(--dppt-tint); }
      .dppt .dppt-asset-preview p { margin: 6px; }
      .dppt .dppt-asset img {
        display: block; width: 100%; height: 91px; object-fit: contain;
        background: var(--dsw-alias-label-on-color); border-radius: 5px;
      }
      .dppt .dppt-asset-head { display: flex; justify-content: space-between; align-items: center; gap: 4px; margin-bottom: 3px; }
      .dppt .dppt-asset-head h4 { min-width: 0; margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dppt .dppt-asset-head .dppt-button { flex: none; }
      .dppt .dppt-asset .dppt-row { margin-top: 4px; }
      .dppt .dppt-zoom { grid-column: 1 / -1; }
      .dppt .dppt-zoom img { height: min(232px, var(--dppt-panel-height) - 68px); }

      .dppt .dppt-sketch { display: grid; gap: 6px; }
      .dppt .dppt-toolbox, .dppt .dppt-toolgroup, .dppt .dppt-asset-picker { display: flex; align-items: center; gap: 3px; }
      .dppt .dppt-toolbox { flex-wrap: wrap; gap: 4px; }
      .dppt .dppt-toolgroup {
        gap: 0;
        flex-wrap: wrap;
        padding: 1px;
        background: var(--dppt-tint);
        border-radius: 7px;
      }
      .dppt .dppt-toolbox .dppt-button:not([aria-pressed="true"]) { color: var(--dsw-alias-label-secondary); }
      .dppt .dppt-mark-button { min-height: 26px; padding-inline: 4px; border-color: transparent; }
      .dppt .dppt-swatches .dppt-swatch-button { width: 24px; }
      .dppt .dppt-swatch {
        width: 11px; height: 11px; border-radius: 50%;
        box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-label-primary) 32%, transparent);
      }
      .dppt .dppt-swatch-button[aria-pressed="true"] .dppt-swatch { outline: 1px solid var(--dppt-accent); outline-offset: 2px; }
      .dppt .dppt-asset-picker { min-width: 0; max-width: 100%; margin-inline-start: auto; }
      .dppt .dppt-asset-picker select { width: 144px; max-width: 100%; min-height: 27px; }
      .dppt .dppt-board-text { width: min(100%, 280px); }
      .dppt .dppt-editor-grid {
        display: grid; grid-template-columns: minmax(0, min(63%, var(--dppt-sheet-width))) minmax(136px, 1fr);
        gap: 9px; align-items: start;
      }
      .dppt .dppt-canvas {
        display: block;
        width: 100%;
        max-width: var(--dppt-sheet-width);
        height: auto;
        aspect-ratio: 16 / 9;
        outline: 1px solid var(--dppt-edge);
        outline-offset: -1px;
        border-radius: 7px;
        background: var(--dsw-alias-label-on-color);
        touch-action: none;
        cursor: crosshair;
      }
      .dppt .dppt-live-slide {
        position: relative; width: 100%; max-width: var(--dppt-sheet-width); aspect-ratio: 16 / 9;
        border-radius: 7px; overflow: hidden; outline: 1px solid var(--dppt-edge);
        outline-offset: -1px; background: var(--dppt-tint);
      }
      .dppt .dppt-live-frame {
        position: absolute; inset: 0; width: 1280px; height: 720px; border: 0; transform-origin: top left;
      }
      .dppt .dppt-player-error { margin-top: 5px; }
      .dppt .dppt-editor-notes .dppt-field { margin-block: 4px; }
      .dppt .dppt-editor-notes > .dppt-field:first-child { margin-top: 0; }
      .dppt .dppt-editor-notes textarea { padding-block: 3px; line-height: 1.25; }
      .dppt .dppt-editor-notes .dppt-editor-hint, .dppt .dppt-editor-notes .dppt-editor-error { margin: 2px 0 0; font-size: 11px; }
      .dppt .dppt-editor-hint { color: var(--dsw-alias-label-secondary); }
      .dppt .dppt-area-note { display: flex; align-items: flex-end; gap: 4px; margin: 4px 0; }
      .dppt .dppt-area-note .dppt-field { flex: 1; margin: 0; }

      .dppt .dppt-review {
        --dppt-sheet-width: calc(max(104px, var(--dppt-panel-height) - 115px) * 16 / 9);
        display: grid; grid-template-columns: 80px minmax(0, 1fr); gap: 9px; align-items: start;
      }
      .dppt .dppt-review-head {
        display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 4px 8px;
        margin-bottom: 5px;
      }
      .dppt .dppt-modes { display: flex; flex-wrap: wrap; gap: 2px; padding: 1px; background: var(--dppt-tint); border-radius: 7px; }
      .dppt .dppt-modes .dppt-button { min-height: 25px; padding: 2px 6px; border-color: transparent; }
      .dppt .dppt-modes .dppt-icon, .dppt .dppt-slide-label .dppt-icon { width: 13px; height: 13px; }
      .dppt .dppt-review-head > span { white-space: nowrap; font-size: 11px; }
      .dppt .dppt-complete { color: var(--dppt-success); }
      .dppt .dppt-slides {
        display: flex; flex-direction: column; gap: 4px;
        max-height: calc(var(--dppt-panel-height) - 56px);
        overflow: auto; scrollbar-width: thin; padding: 2px;
      }
      .dppt .dppt-slide-tile { min-width: 0; }
      .dppt .dppt-slide-button { display: grid; justify-content: stretch; gap: 2px; width: 100%; padding: 3px; text-align: start; }
      .dppt .dppt-slide-button[data-review-status="approved"] {
        box-shadow: inset 0 0 0 1.5px var(--dsw-alias-state-success-primary);
      }
      .dppt .dppt-slide-button[data-review-status="pending"] {
        box-shadow: inset 0 0 0 1.5px var(--dsw-alias-state-error-primary);
      }
      .dppt .dppt-slide-preview {
        display: grid; place-items: center; width: 100%; aspect-ratio: 16 / 9; overflow: hidden;
        background: var(--dppt-tint); border-radius: 3px; contain: size;
      }
      .dppt .dppt-slide-placeholder {
        max-width: 100%; padding: 3px; font-size: 10px; line-height: 1.3; text-align: center;
        white-space: normal; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden;
      }
      .dppt .dppt-slide-preview img { display: block; width: 100%; height: 100%; object-fit: contain; }
      .dppt .dppt-slide-label, .dppt .dppt-slide-check { display: flex; align-items: center; gap: 3px; font-size: 10px; }
      .dppt .dppt-slide-label { justify-content: space-between; }
      .dppt .dppt-slide-check { min-height: 22px; padding-inline-start: 2px; color: var(--dsw-alias-label-secondary); }

      .dppt .dppt-actions {
        position: sticky; bottom: -8px; z-index: 1;
        display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 5px;
        margin-top: 7px; padding: 5px 0; border-top: 1px solid var(--dppt-edge);
        background: var(--dsw-alias-card-fill);
      }
      .dppt .dppt-export { flex: 1; min-width: 145px; }
      .dppt .dppt-export .dppt-row { flex-wrap: nowrap; }
      .dppt .dppt-export .dppt-button { flex: none; white-space: nowrap; }
      .dppt .dppt-export code {
        flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        color: var(--dsw-alias-label-secondary); font-size: 10px;
      }
      .dppt .dppt-export p { margin: 3px 0 0; }
      .dppt .dppt-pptx { margin-top: 6px; overflow-wrap: anywhere; font-size: 12px; }
      .dppt .dppt-pptx .dppt-row { flex-wrap: wrap; }
      .dppt .dppt-pptx details { max-height: 115px; overflow: auto; margin-top: 4px; }
      .dppt .dppt-pptx summary { cursor: pointer; }
      .dppt .dppt-rules { margin-bottom: 8px; border: 1px solid var(--dppt-edge); padding: 7px; border-radius: 8px; }
      .dppt .dppt-rule-options { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 148px), 1fr)); gap: 4px; margin: 5px 0; }
      .dppt .dppt-rule-options label { display: flex; align-items: baseline; gap: 4px; }

      @container (max-width: 580px) {
        .dppt .dppt-tabs .dppt-button { padding-inline: 5px; }
        .dppt .dppt-review { grid-template-columns: 67px minmax(0, 1fr); gap: 7px; }
      }
      @container (max-width: 500px) {
        .dppt .dppt-editor-grid, .dppt .dppt-review { grid-template-columns: minmax(0, 1fr); }
        .dppt .dppt-slides { flex-direction: row; max-height: none; }
        .dppt .dppt-slide-tile { width: 90px; flex: none; }
        .dppt .dppt-slide-button { display: flex; justify-content: start; min-height: 26px; gap: 4px; }
        .dppt .dppt-slide-preview { width: 30px; flex: none; }
        .dppt .dppt-slide-label { flex: 1; }
        .dppt .dppt-review .dppt-editor-grid { display: contents; }
        .dppt .dppt-review .dppt-sheet { grid-row: 1; }
        .dppt .dppt-export { min-width: 0; flex: 1 0 auto; }
        .dppt .dppt-export code, .dppt .dppt-copy-label { display: none; }
      }
      @container (max-width: 465px) {
        .dppt .dppt-tabs .dppt-tab-label, .dppt:not(:fullscreen) .dppt-fullscreen-label { display: none; }
      }

      .dppt:fullscreen {
        --dppt-fullscreen-gutter: clamp(12px, 2vw, 28px);
        --dppt-panel-height: calc(100dvh - 64px);
        --dppt-sheet-width: calc(max(140px, var(--dppt-panel-height) - 110px) * 16 / 9);
        display: flex;
        flex-direction: column;
        width: 100%;
        max-width: none;
        height: 100%;
        margin: 0;
        border: 0;
        border-radius: 0;
        font-size: 14px;
      }
      .dppt:fullscreen .dppt-bar {
        flex: none;
        padding: 8px var(--dppt-fullscreen-gutter);
        border-bottom: 1px solid var(--dppt-edge);
      }
      .dppt:fullscreen .dppt-button { min-height: 34px; }
      .dppt:fullscreen .dppt-icon-button { width: 34px; }
      .dppt:fullscreen .dppt-swatch-button { width: 30px; }
      .dppt:fullscreen .dppt-icon { width: 17px; height: 17px; }
      .dppt:fullscreen .dppt-stage { font-size: 13px; }
      .dppt:fullscreen .dppt-workspace { display: flex; flex: 1; min-height: 0; }
      .dppt:fullscreen .dppt-workspace[hidden] { display: none; }
      .dppt:fullscreen .dppt-panel {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-width: 0;
        max-height: none;
        padding: 14px var(--dppt-fullscreen-gutter);
        border: 0;
        border-radius: 0;
      }
      .dppt:fullscreen .dppt-panel > * { flex-shrink: 0; }
      .dppt:fullscreen .dppt-feedback { padding-inline: var(--dppt-fullscreen-gutter); }
      .dppt:fullscreen .dppt-actions { bottom: -14px; margin-top: auto; padding: 9px 0; }
      .dppt:fullscreen .dppt-toolbox { gap: 6px; }
      .dppt:fullscreen .dppt-asset-picker select { width: 200px; min-height: 34px; }
      .dppt:fullscreen .dppt-review {
        --dppt-sheet-width: calc(max(140px, var(--dppt-panel-height) - 154px) * 16 / 9);
      }
      .dppt:fullscreen .dppt-slide-label,
      .dppt:fullscreen .dppt-slide-check,
      .dppt:fullscreen .dppt-review-head > span { font-size: 12px; }
      .dppt:fullscreen .dppt-editor-notes > .dppt-field textarea { min-height: 72px; }
      .dppt:fullscreen .dppt-editor-notes .dppt-editor-hint,
      .dppt:fullscreen .dppt-editor-notes .dppt-editor-error { font-size: 13px; }
      .dppt:fullscreen .dppt-asset img { height: min(22dvh, 240px); }
      .dppt:fullscreen .dppt-zoom img { height: min(65dvh, 640px); }

      @container (min-width: 740px) {
        .dppt:fullscreen .dppt-review {
          grid-template-columns: clamp(96px, 10cqi, 138px) minmax(0, 1fr); gap: 16px;
        }
        .dppt:fullscreen .dppt-editor-grid {
          grid-template-columns: minmax(0, var(--dppt-sheet-width)) clamp(190px, 25cqi, 320px); gap: 16px;
        }
      }
    `;

    const TOGGLE_STYLES = `
      .dppt-research-toggle {
        display: inline-flex; align-items: center; gap: 4px; max-width: 160px; height: 28px; padding: 0 8px;
        border: 0; border-radius: 8px; background: transparent; color: var(--dsw-alias-label-secondary);
        font: inherit; font-size: 12px; white-space: nowrap; cursor: pointer;
      }
      .dppt-research-toggle:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
      .dppt-research-toggle[aria-pressed="true"] {
        background: color-mix(in srgb, var(--dsw-alias-brand-primary-new-colorprimary-new-color) 12%, transparent);
        color: color-mix(in srgb, var(--dsw-alias-brand-primary-new-colorprimary-new-color) 76%, var(--dsw-alias-label-primary));
      }
      .dppt-research-toggle:disabled { opacity: .5; cursor: default; }
      .dppt-research-toggle:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary-new-colorprimary-new-color); outline-offset: 1px; }
      .dppt-research-toggle .dppt-icon { display: block; flex: none; width: 14px; height: 14px; }
      .dppt-research-toggle span { overflow: hidden; text-overflow: ellipsis; }
    `;

    // Per-session switch beside the model picker. The host keeps the value in project.json.
    function ResearchToggle({ t, sessionId, revision, readView, runCommand }) {
      const [enabled, setEnabled] = useState(true);
      const [pending, setPending] = useState(false);
      const [failed, setFailed] = useState('');
      useEffect(() => {
        const controller = new AbortController();
        readView(sessionId, { kind: 'research' }, controller.signal).then(value => {
          if (!controller.signal.aborted) setEnabled(value.enabled);
        }, () => {});
        return () => controller.abort();
      }, [readView, sessionId, revision]);
      async function toggle() {
        const next = !enabled;
        setPending(true);
        setFailed('');
        try {
          const result = await runCommand(sessionId, '/ppt-action ' + JSON.stringify({ action: 'research-setting', enabled: next }), []);
          const outcome = result.value?.result;
          if (!result.ok || outcome?.kind !== 'success') throw new Error(result.error?.message || outcome?.text || t('viewFailed'));
          setEnabled(next);
        } catch (reason) {
          setFailed(reason?.message || t('viewFailed'));
        } finally {
          setPending(false);
        }
      }
      const hint = failed || t('researchToggleHint');
      return h(React.Fragment, null,
        h('style', null, TOGGLE_STYLES),
        h('button', {
          type: 'button', className: 'dppt-research-toggle', 'aria-pressed': enabled, disabled: pending,
          title: hint, 'aria-description': hint, onClick: toggle,
        }, icon('search'), h('span', null, t('researchToggle'))));
    }

    return {
      inject: ['slots', 'locale', 'connection', 'remote', 'remote:commands'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, copy));
        const readView = async (sessionId, value, signal) => {
          const result = await ctx.connection.rpc.call('/api', 'dsh-ppt/view', { ...value, sessionId }, signal);
          if (!result.ok) throw new Error(result.error?.message);
          return result.value;
        };
        const runCommand = (sessionId, line, attachments) => ctx.remote.commands.execute(sessionId, line, attachments);

        // A child inherits the preset, but only the root owns a project and teacher commands.
        function usePptRoot({ sessionId, useProjection }) {
          const preset = useProjection?.('agentPreset');
          const view = useProjection?.('dsh-ppt');
          return sessionId && preset === 'dsh-ppt' && view?.subagent === false ? view : null;
        }

        function Dock(props) {
          const view = usePptRoot(props);
          return view && h(Panel, { ...props, revision: view.revision, key: props.sessionId, readView, runCommand });
        }

        function Research(props) {
          const view = usePptRoot(props);
          if (!view) return null;
          const t = props.t ?? (key => copy.zh[key] ?? key);
          return h(ResearchToggle, { ...props, t, revision: view.revision, key: props.sessionId, readView, runCommand });
        }

        ctx.slots.inject('conversation.input.dock', () =>
          ctx.slots.register({ name: 'conversation.input.dock', id: NS, order: 7, locale: NS }, Dock));
        ctx.slots.inject('conversation.input.right', () =>
          ctx.slots.register({ name: 'conversation.input.right', id: NS + '-research', order: 0, locale: NS }, Research));
      },
    };

  },
});
