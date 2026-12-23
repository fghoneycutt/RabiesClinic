// PDF-only layout modeled on the Person County "Bite Report" paper form.

interface Question { id: string; type: string; label?: string; staffOnly?: boolean }
interface Section { title?: string; questions: Question[] }
type Data = Record<string, any>;

// Optional logos: use same-origin paths, e.g. '/images/animal-services.png'
const LEFT_LOGO = '';
const RIGHT_LOGO = '';

// Label matching is only a fallback for reports saved without mappings.
const FIELDS = {
  incidentNumber: /incident\s*(#|number|no\b)/i,
  dateBitten: /date.*(bite|bitten)|bite date/i,
  parentName: /parent|guardian/i,
  biteLocation: /(location|where).*body|body (part|location)/i,
  skinBroken: /skin.*brok/i,
  bled: /\bbled\b|bleed/i,
  wound: /describe.*wound|wound desc/i,
  woundType: /puncture|laceration/i,
  hospital: /facility|name of (the )?hospital|hospital name/i,
  hospitalVisited: /hospital|urgent care/i,
  rabiesTest: /tested for rabies|rabies test/i,
  incidentLocation: /incident (location|address)|(location|address) of (the )?(bite|incident)/i,
  details: /detail|investigation|narrative|what happened/i,
  quarantineEnd: /(end|release).*quarantine|quarantine.*end/i,
  quarantineDate: /date.*quarantin|quarantine.*(date|start)/i,
  quarantineLocation: /quarantine/i,
  reportedDate: /date reported|reported date/i,
  reportedBy: /reported by|reporter/i,
  healthDept: /health dep/i,
  results: /result/i,
  officer: /animal control|officer/i,
  todayDate: /today/i,
};

const escapeHtml = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const format = (value: any): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.map(format).filter(Boolean).join(', ');
  if (typeof value === 'object') {
    if (value.method === 'typed') return value.value ?? '';
    if (value.method === 'drawn') return 'Drawn signature on file';
    return Object.entries(value)
      .map(([key, v]) => [key.replace(/_/g, ' '), format(v)])
      .filter(([, v]) => v)
      .map(([key, v]) => `${key}: ${v}`)
      .join('; ');
  }
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  return date ? `${+date[2]}/${+date[3]}/${date[1]}` : String(value);
};

export const buildBiteReportPdf = (
  reportId: number | string,
  sections: Section[], // pass the visible sections
  responses: Data,
  mappings: Record<string, { questionId: string } | undefined> = {}
): HTMLElement => {
  const questions = sections
    .flatMap(section => section.questions)
    .filter(q => q.type !== 'content' && q.type !== 'file_upload');
  // Reserve mapped questions so label matching cannot reuse them.
  const used = new Set<string>(
    Object.entries(mappings)
      .filter(([field]) => field.startsWith('bite_'))
      .map(([, source]) => source?.questionId ?? '')
  );
  const mapped = (field: string) =>
    questions.find(q => q.id === mappings[field]?.questionId);

  const take = (match: (q: Question) => boolean): Question | undefined => {
    const found = questions.find(q => !used.has(q.id) && match(q));
    if (found) used.add(found.id);
    return found;
  };

  const answers = {} as Record<keyof typeof FIELDS, string>;
  (Object.keys(FIELDS) as (keyof typeof FIELDS)[]).forEach(key => {
    const field = `bite_${key}`;
    const q = mappings[field]
      ? mapped(field)
      : take(
          item => !/owner_|animal_/.test(item.type) && FIELDS[key].test(item.label ?? '')
        );
    answers[key] = q ? format(responses[q.id]) : '';
  });

  // People are identified by the title of the section they are in.
  const person = (field: string, title: RegExp): Data => {
    if (mappings[field]) return responses[mappings[field]!.questionId] || {};
    const ids = sections
      .filter(section => title.test(section.title ?? ''))
      .flatMap(section => section.questions.map(q => q.id));
    const q = take(
      item => item.type.startsWith('owner_information') && ids.includes(item.id)
    );
    return (q && responses[q.id]) || {};
  };
  const victim = person('bite_victim', /victim/i);
  const owner = person('bite_owner', /owner|suspect/i);

  const animalQuestion = mappings.bite_animal
    ? mapped('bite_animal')
    : take(q => q.type.startsWith('animal_information'));
  const animal: Data = (animalQuestion && responses[animalQuestion.id]) || {};
  const capitalize = (value: string) =>
    value.charAt(0).toUpperCase() + value.slice(1);
  const age = [
    animal.age_years ? `${animal.age_years} yr` : '',
    animal.age_months ? `${animal.age_months} mo` : '',
  ].filter(Boolean).join(' ');

  const e = escapeHtml;
  const name = (p: Data) => [p.first_name, p.last_name].filter(Boolean).join(' ');
  const street = (p: Data) => [p.address, p.secondary_address].filter(Boolean).join(', ');
  const cityLine = (p: Data) =>
    [p.city, [p.state, p.zip_code].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const cell = (label: string, value = '') => `<td>${label ? `${label}: ` : ''}${e(value)}</td>`;
  const row = (...cells: string[]) => `<tr>${cells.join('')}</tr>`;
  const blank = (value: string, width = 150) =>
    `<span class="blank" style="min-width:${width}px">${e(value)}</span>`;
  const yesNo = (value: string) => {
    const mark = (letter: string, on: boolean) => (on ? `<b class="pick">${letter}</b>` : letter);
    return `${mark('Y', /^y/i.test(value))} / ${mark('N', /^n/i.test(value))}`;
  };
  const logo = (src: string) =>
    `<div class="logo">${src ? `<img src="${e(src)}" alt="">` : ''}</div>`;

  const root = document.createElement('div');
  root.innerHTML = `
  <style>
    .br-pdf { width: 7.6in; background: #fff; color: #000; font: 12px/1.5 Arial, sans-serif; }
    .br-pdf .head { display: flex; align-items: center; text-align: center; }
    .br-pdf .head > .title { flex: 1; font-weight: 700; }
    .br-pdf h1 { margin: 0 0 4px; color: #17609c; font-size: 20px; font-weight: 700; }
    .br-pdf .logo { width: 100px; }
    .br-pdf .logo img { max-width: 100px; max-height: 100px; }
    .br-pdf table { width: 100%; margin: 12px 0; border-collapse: collapse; table-layout: fixed; }
    .br-pdf td { border: 1px solid #999; padding: 1px 4px; vertical-align: top; overflow-wrap: anywhere; }
    .br-pdf .line { margin: 6px 0; }
    .br-pdf .blank { display: inline-block; border-bottom: 1px solid #000; margin: 0 8px 0 2px; }
    .br-pdf .pick { border-bottom: 2px solid #000; }
    .br-pdf .long { border-bottom: 1px solid #000; padding-bottom: 8px; margin: 8px 0; white-space: pre-wrap; overflow-wrap: anywhere; }
    .br-pdf .block { break-inside: avoid; page-break-inside: avoid; }
  </style>
  <div class="br-pdf">
    <div class="head">
      ${logo(LEFT_LOGO)}
      <div class="title">
        <h1>Person County Animal Control</h1>
        2103 Chub Lake Rd<br>Roxboro, NC 27574<br>(336) 597-1741<br><br>Bite Report
      </div>
      ${logo(RIGHT_LOGO)}
    </div>
    <div class="line"><b>KELLI LEWIS, DIRECTOR</b></div>
    <div class="line"><b>Incident #:</b> ${e(answers.incidentNumber || reportId)}</div>

    <table class="block">
      <colgroup><col style="width:60%"><col></colgroup>
      ${row('<td><b>Victim</b></td>', '<td></td>')}
      ${row(cell('Date Bitten', answers.dateBitten), '<td></td>')}
      ${row(cell('Name', name(victim)), cell('Phone', victim.phone))}
      ${row(cell('Address', street(victim)), '<td></td>')}
      ${row(cell('', cityLine(victim)), '<td></td>')}
      ${row(cell('Date of Birth', format(victim.date_of_birth)), cell('Race', victim.race))}
      ${row(cell('What Gender does the victim identify as', victim.gender), '<td></td>')}
      ${row(cell('Parents Name if minor', answers.parentName), '<td></td>')}
    </table>

    <div class="line">Location of Bite on Body: ${blank(answers.biteLocation, 260)}</div>
    <div class="line">Skin Broken: ${blank('', 8)}${yesNo(answers.skinBroken)}
      &nbsp;&nbsp; Bled: ${yesNo(answers.bled)}
      &nbsp;&nbsp; Describe Wound: ${blank(answers.wound)}</div>
    <div class="line">Puncture or Laceration: ${blank(answers.woundType, 170)}</div>
    <div class="line">Hospital: ${blank(answers.hospital || (/^n/i.test(answers.hospitalVisited) ? 'None' : ''))}</div>
    <div class="long"><b>Incident Location:</b> ${e(answers.incidentLocation)}</div>
    <div class="long"><b>Details of Investigation:</b> ${e(answers.details)}</div>

    <table class="block">
      <colgroup><col style="width:60%"><col></colgroup>
      ${row('<td><b>Animal Owner/Suspect</b></td>', '<td></td>')}
      ${row(cell('Name', name(owner)), cell('Phone', owner.phone))}
      ${row(cell('Address', street(owner)), '<td></td>')}
      ${row(cell('', cityLine(owner)), '<td></td>')}
    </table>

    <table class="block">
      <colgroup><col style="width:51%"><col style="width:32%"><col></colgroup>
      ${row('<td><b>Animal</b></td>', '<td></td>', '<td></td>')}
      ${row(cell('Name', format(animal.name)), '<td></td>', '<td></td>')}
      ${row(cell('Species', capitalize(format(animal.species))), cell('Breed', format(animal.primary_breed)), cell('Gender', capitalize(format(animal.sex))))}
      ${row(cell('Color', format(animal.primary_color)), cell('Age', age), '<td></td>')}
      ${row(cell('RV Tag', format(animal.rabies_tag_number)), cell('Vet', format(animal.vet)), cell('Expires', format(animal.rabies_expiration_date)))}
    </table>

    <div class="block">
      <div class="line">Quarantine Location: ${blank(answers.quarantineLocation)}
        Date Quarantined: ${blank(answers.quarantineDate, 90)}</div>
      <div class="line">End Quarantine Date: ${blank(answers.quarantineEnd, 90)}</div>
      <div class="line">Biting Reported by: ${blank(answers.reportedBy)}
        Date Reported: ${blank(answers.reportedDate, 90)}</div>
      <div class="line">If Applicable, animal to be tested: Sent to Health Dept: ${blank(answers.healthDept || (/^n/i.test(answers.rabiesTest) ? 'N/A' : ''), 90)}
        Results: ${blank(answers.results, 110)}</div>
      <div class="line"><b>Animal Control:</b> ${blank(answers.officer, 200)}
        <b>Today's Date:</b> ${blank(answers.todayDate || new Date().toLocaleDateString('en-US'), 150)}</div>
    </div>
  </div>`;

  return root;
};