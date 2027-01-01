import assert from 'node:assert/strict';
import test from 'node:test';
import { materialExtractionPrompt, pptPrompt, subagentPrompt } from '../src/prompt.js';
import { subagentDraftState } from '../src/research.js';

const project = {
  directory: 'lesson',
  rules: '仅封面左上放校名，右下放日期。',
  state: {
    ...subagentDraftState(),
    pageFixes: [{ status: 'running', name: 'ppt-fix-page-1', childId: 'worker' }],
  },
};

const heading = '【课件页面设计】';
function designSection(prompt) {
  const parts = prompt.split(heading);
  assert.equal(parts.length, 2, 'expected one page design section');
  return parts[1].split('【')[0].trim();
}

test('the draft prompt specifies layering, two sizes across states, corner text and layout fallback', () => {
  const design = designSection(pptPrompt(project, 'draft'));
  assert.match(design, /主体.*叠放.*遮挡/);
  assert.match(design, /首帧.*共用最多两档字号/);
  assert.match(design, /大字.*小字.*按钮.*代码.*标注/);
  assert.match(design, /公式上下标.*原始截图/);
  assert.match(design, /四角.*最多一个角.*页码.*按钮/);
  assert.match(design, /模板.*自由布局.*HTML/);
  assert.match(design, /逐页自查.*实际字号.*角/);
  assert.match(design, /教师明确.*指定范围/);
});

test('main and both repair roles share the same rules regardless of enabled design skills', () => {
  const design = designSection(pptPrompt(project, 'draft'));
  const custom = {
    ...project,
    state: { ...project.state, disabledSkills: ['html-slide-design'], enabledSkills: ['imported-example'] },
  };
  const batch = subagentPrompt(custom, 'fix', 'batch');
  const single = subagentPrompt(custom, 'fix', 'worker');
  assert.match(batch, /【PPT 修改子 Agent】/);
  assert.match(single, /【PPT 单页修复子 Agent】/);
  assert.match(pptPrompt(custom, 'review'), /本页的版式例外.*适用范围/);
  const stages = ['interview', 'assets', 'draft', 'review', 'revision'];
  for (const prompt of [...stages.map(stage => pptPrompt(custom, stage)), batch, single]) {
    assert.equal(designSection(prompt), design);
    assert.ok(prompt.includes(project.rules));
  }
});

test('research, skill search and material extraction stay independent of slide design', () => {
  for (const prompt of [
    subagentPrompt(project, 'research'),
    pptPrompt(project, 'draft', 'searching'),
    pptPrompt(project, 'draft', 'done'),
    materialExtractionPrompt('extracting', project.rules),
    materialExtractionPrompt('drafted', project.rules),
  ]) {
    assert.ok(!prompt.includes(heading));
  }
});

test('dense lessons split by teaching question, while only the parent chooses model and effort', () => {
  const single = subagentPrompt(project, 'fix', 'worker');
  const batch = subagentPrompt(project, 'fix', 'batch');
  for (const prompt of [pptPrompt(project, 'draft'), single, batch]) {
    assert.match(prompt, /一张画面只解决一个教学问题.*教师备注.*上下文/);
    assert.match(prompt, /内容密集时主动拆页/);
    assert.match(prompt, /slideCount.*多张合计一页.*physicalSlideCount.*split_slide.*parts.*ppt_page_verify/);
  }
  assert.match(single, /本任务拆出的续页/);
  for (const stage of ['interview', 'review', 'revision']) {
    const prompt = pptPrompt(project, stage);
    assert.match(prompt, /Flash-high < Flash-max < Pro-high < Pro-max/);
    assert.match(prompt, /只有复杂问题才用 Pro.*普通任务不因 Flash 缺席而升到 Pro/);
    assert.match(prompt, /先排除不能读图.*支持读图的 Flash-max/);
  }
  for (const prompt of [single, batch, subagentPrompt(project, 'research')]) assert.doesNotMatch(prompt, /Pro-high/);
});
