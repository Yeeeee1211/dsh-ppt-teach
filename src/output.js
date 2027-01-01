// Shared by the final HTML, the converter and both download paths.
export function outputStem(title) {
  const clean = title.normalize('NFC')
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, ' ')
    .replace(/\s+/gu, ' ').trim();
  // Keep room for revision, export ID and extension, even on UTF-8 filesystems.
  const stem = Array.from(clean).slice(0, 52).join('').replace(/[. ]+$/, '') || '课件';
  return /^(?:con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³]) *(?:\.|$)/i.test(stem) ? '_' + stem : stem;
}

export function finalFile(project) {
  // Old projects keep pointing at the exact approved file, including local edits.
  return project.state.finalLocation === 'output'
    ? project.files('output', outputStem(project.deck.title) + '.html')
    : project.files('decks', project.deck.deckId + '-final.html');
}
