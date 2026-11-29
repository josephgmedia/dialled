export function draftElapsed(draft,now=Date.now()){
  if(!draft||!Number.isFinite(draft.elapsed)||draft.elapsed<0||!Number.isFinite(draft.savedAt))return null;
  const elapsed=draft.elapsed+(draft.running?Math.max(0,now-draft.savedAt):0);
  return elapsed<=7*24*60*60*1000?elapsed:null;
}
