---
name: animations
description: 用 CSS 和原生 JavaScript 编排可看清变化、步骤和因果关系的 HTML 课件动效。
license: MIT
---

# 教学动画与交互

先确定学生在哪一刻需要看见什么变化。读完教案再选表现手法。举例说清要突出的是先后、路径、空间关系、对照，还是状态变化。把主演示和必要的辅助揭示编排成一段连贯过程。

- 根据内容使用有方向的移动、路径绘制、形态变化、依次出现、高亮或遮罩揭示。题目和关键标签在阅读时保持稳定。
- 对简单衔接用 CSS transition 或 keyframes。需要编排时序、响应操作或重播时，用原生 JavaScript 和 Web Animations API。优先用 CSS `transform`、`opacity` 表达连续运动。
- 触发和播放由页面代码决定。可按页实现自动、点按、分支交互或其他适合课堂的方式。使用键盘可操作的原生控件，留出讲解和阅读的时间。
- 为系统减少动态效果的偏好保留等价的内容或可读的关键状态。首屏能理解页面用途，过程结束后关键信息留在画面上。
- 在 PPT 工具的 16:9 实时预览里检查首帧、过程和结束画面。使用离线可运行的 HTML、CSS 和 JavaScript。

改编自 [Animations](https://github.com/mthines/agent-skills/blob/504e9fae5e9938ea3496ce1ee99e98765c454178/skills/design/animations/SKILL.md)。动效建议已针对课堂放映和 dsh-ppt 审核流程调整。许可见同目录 `LICENSE`。
