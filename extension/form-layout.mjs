// Keep paired controls in explicit rows, independent of the host's label styles.
export function fieldRow(doc,label,control){
 const row=doc.createElement('div');row.className='bf-field-row';
 const title=doc.createElement('label');title.className='bf-field-label';title.textContent=label;title.htmlFor=control.id;
 row.append(title,control);return row;
}
export function checkRow(doc,label,control){
 const row=doc.createElement('label');row.className='bf-check-row';
 const title=doc.createElement('span');title.className='bf-check-text';title.textContent=label;
 row.append(control,title);return row;
}
