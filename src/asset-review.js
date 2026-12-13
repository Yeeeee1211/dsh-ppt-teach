import { newId, requireThat, textField, validId } from './store.js';

export const inAssetReview = state => Boolean(state?.assets?.some(item => ['pending', 'revise'].includes(item.status)));
export const isAssetMessage = message => /^dsh-ppt-asset-[a-f0-9]{32}$/.test(message.id ?? '');

// The native question composer replaces the entire input dock. Leave the question on the
// returned SVG instead, and finish the tool call without waiting on the renderer.
export function askAboutAsset(state, args) {
  const asset = state.assets.find(item => item.id === validId(args.assetId));
  requireThat(asset?.status === 'revise', 'PPT_STAGE', '只能就教师已退回的 SVG 提问。');
  requireThat(!asset.question, 'PPT_STAGE', '这张图已有待回答的问题，请先处理其他素材或结束回复。');
  const question = textField(args.question, 300, '素材问题', true);
  const options = args.options ?? [];
  requireThat(Array.isArray(options) && options.length <= 4, 'BAD_ARGS', '请提供至多 4 个简短选项。');
  const choices = options.map(option => textField(option, 200, '素材选项', true));
  requireThat(new Set(choices).size === choices.length, 'BAD_ARGS', '素材选项不能重复。');
  asset.question = { id: newId('question'), question, options: choices };
  return { assetId: asset.id, pending: true, message: '问题已显示在该 SVG 下方。请先处理其他素材或结束回复，教师回答后会自动通知你。' };
}

export function reviewAsset(state, request) {
  const asset = state.assets.find(item => item.id === validId(request.id));
  requireThat(asset && ['pending', 'revise'].includes(asset.status), 'PPT_STAGE', '这张素材已处理。');
  const { decision } = request;
  if (decision === 'answer') {
    const pending = asset.question;
    requireThat(asset.status === 'revise' && pending && request.questionId === pending.id,
      'PPT_STAGE', '这个问题已处理或已更新，请查看当前素材。');
    const { option } = request;
    requireThat(option === undefined || Number.isSafeInteger(option) && option >= 0 && option < pending.options.length,
      'BAD_SELECTION', '请从当前问题中选择答案。');
    const choice = option === undefined ? '' : pending.options[option];
    const note = textField(request.note ?? '', 1000, '补充回答');
    const answer = [choice, note].filter(Boolean).join('\n');
    requireThat(answer, 'BAD_TEXT', '请选择一项或填写回答。');
    asset.clarification = { question: pending.question, answer };
    delete asset.question;
  } else if (decision === 'revise') {
    requireThat(!asset.question, 'PPT_STAGE', '这张图已有待回答的问题，请在图下提交回答。');
    asset.feedback = textField(request.note ?? '', 1000, '素材修改意见');
    asset.status = 'revise';
    delete asset.clarification;
  } else {
    requireThat(decision === 'discard' || decision === 'approve' && asset.status === 'pending',
      'BAD_ACTION', '请审核当前待审的 SVG。');
    asset.status = decision === 'discard' ? 'discarded' : 'approved';
    delete asset.question;
    return;
  }
  const reply = asset.clarification;
  return ['请处理退回的 SVG「' + asset.name + '」（' + asset.id + '）。',
    asset.feedback && '修改意见：' + asset.feedback,
    reply && '追问：' + reply.question + '\n我的回答：' + reply.answer,
    '请核对最新状态后提交替换图。如需澄清，请在图下提问。',
  ].filter(Boolean).join('\n');
}

// Preserve any unsent chat draft and deliver the answer even when the panel is fullscreen.
export function notifyAssetReview(agent, text) {
  agent.followup({ id: newId('dsh-ppt-asset'), role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text }] });
}
