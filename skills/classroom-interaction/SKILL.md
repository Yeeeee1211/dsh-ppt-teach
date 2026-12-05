---
name: classroom-interaction
description: 为个别 HTML 课件页面设计练习、揭示答案和可重试的反馈。
---

# 单页课堂互动

从学生需要做的动作出发。可以先预测、选答案、排序、比对材料，再由页面显示解析或下一步。用常见的课堂语言标记动作，例如「查看解析」和「再试一次」。

- 优先用原生 `<button>` 或表单控件，提供清晰焦点。让鼠标和键盘都能完成操作。
- 写清题干和反馈，给学生留出思考时间。反馈通过文字说明原因，也可用短暂的高亮、移动或揭示帮助定位。
- 页面 JavaScript 负责题目的变化、动作触发和重置。保持状态局限于这一页，使页面可以单独预览、离线放映和重新开始。
- 发布前检查首屏、互动中和结束后的内容。老师必须可以先看题，再决定何时给学生看解析。

参考 [Animations](https://github.com/mthines/agent-skills/blob/504e9fae5e9938ea3496ce1ee99e98765c454178/skills/design/animations/SKILL.md) 的交互反馈建议。上游许可见 `../animations/LICENSE`。
