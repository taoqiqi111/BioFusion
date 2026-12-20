// Adapted descriptive structure, not a copy of the source worldbook or its mechanics.
export const CYCLE_GUIDES=Object.freeze([
 ['周期当下体感','用简短自然语言描述当前已知的身体不适、部位及变化，如腹部坠痛、腰酸、畏寒或疲劳；不自行诊断。'],
 ['周期情绪与表现','分别记录已经明确的情绪基调及可观察表现，避免编造人物内心或强制情绪变化。'],
 ['周期卫生与护理','仅在有经期护理记录时描述用品、当前状态、已采取的护理和更换需求。'],
 ['周期照料需求','记录角色已表达的休息、保暖、饮水、就医或其他照料需求；不推定意愿。']
]);
export const PREG_GUIDES=Object.freeze([
 ['妊娠认知','区分尚不知情、已有疑虑、已经确认等已知认知状态；未确认不推断怀孕。'],
 ['孕期当下征兆','描述已有的疲劳、恶心、腹部不适等当下感受，不把症状作为妊娠确诊。'],
 ['泌乳与乳房护理','仅在妊娠、产后或哺乳相关记录中描述已知泌乳、乳房胀痛和护理；无记录不推断分泌量。'],
 ['腹中体感与发育观察','记录已知腹部感受、胎动和发育观察，不虚构内部检查或胎儿行为。']
]);
export const guideText=items=>items.map(([name,guide])=>'*'+name+'|'+guide).join('\n');
const cycleNames=new Set(CYCLE_GUIDES.map(x=>x[0])),pregNames=new Set(PREG_GUIDES.map(x=>x[0]));
export const isNarrativeField=name=>cycleNames.has(name)||pregNames.has(name);
export function narrativeRows(rows,kind){
 const names=kind==='pregnancy'?pregNames:cycleNames;
 return (Array.isArray(rows)?rows:[]).filter(x=>names.has(x?.label)&&typeof x.value==='string'&&x.value.trim()&&!['未记录','待记录','待观察','未知','不适用'].includes(x.value.trim()));
}
