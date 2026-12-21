// Server-side knowledge base: picks which manual excerpts to attach to a request.
// Imports use .js extensions so this file also runs as native ESM in the Vercel function.
import { REEFER_GURU_BASE_INSTRUCTION } from '../constants.js';
import { CARRIER_T363_CONTEXT, CARRIER_T318_CONTEXT, CARRIER_T285PL_CONTEXT, CARRIER_T246_CONTEXT, CARRIER_T259_CONTEXT, CARRIER_T257_CONTEXT, CARRIER_T252_CONTEXT } from '../data/thinline.js';
import { CARRIER_T340_CONTEXT, CARRIER_T365_CONTEXT, CARRIER_T340PL_CONTEXT, CARRIER_T362_CONTEXT, CARRIER_T372_CONTEXT, CARRIER_T359_CONTEXT } from '../data/primeline.js';
import { CARRIER_T320_CONTEXT, CARRIER_T292_CONTEXT, CARRIER_T309_CONTEXT, CARRIER_T322_CONTEXT, CARRIER_T327_CONTEXT, CARRIER_T342_CONTEXT } from '../data/eliteline.js';
import { CARRIER_OPTIMALINE_CONTEXT } from '../data/optimaline.js';
import { CARRIER_NATURALINE_INSPECTION_CONTEXT } from '../data/naturaline.js';
import { CARRIER_DATALINE_CONTEXT, CARRIER_LYNX_FLEET_CONTEXT } from '../data/software.js';
import { DAIKIN_LX10F_CONTEXT } from '../data/daikin.js';
import { M750_SEALING_MACHINE_CONTEXT } from '../data/m750-sealing-machine.js';

interface Manual {
  id: string;
  context: string;
  // Product line name (e.g. "ThinLINE"). Naming only the line attaches all of its manuals.
  line?: RegExp;
  // Model numbers, manual numbers and specific features: attach just this manual.
  match: RegExp;
}

const THINLINE = /thin\s*line/i;
const PRIMELINE = /prime\s*line/i;
const ELITELINE = /elite\s*line/i;
const ML5 = /\bML-?5\b|micro\s*-?\s*link\s*5/i;

// Combine a product-line pattern with patterns for one specific manual.
const any = (...patterns: RegExp[]) =>
  new RegExp(patterns.map(p => `(?:${p.source})`).join('|'), 'i');

export const MANUALS: Manual[] = [
  // ThinLINE
  { id: 'T-363', context: CARRIER_T363_CONTEXT, line: THINLINE, match: any(/T-?363/, /541-?5\d\d/) },
  { id: 'T-318', context: CARRIER_T318_CONTEXT, line: THINLINE, match: any(/T-?318/, /541-?[34]\d\d/) },
  { id: 'T-285PL', context: CARRIER_T285PL_CONTEXT, line: THINLINE, match: any(/T-?285/, /511-?3\d\d/) },
  { id: 'T-246', context: CARRIER_T246_CONTEXT, line: THINLINE, match: any(/T-?246/, /69NT20-?274/, /69NT40-?(441|444|454)/) },
  { id: 'T-259', context: CARRIER_T259_CONTEXT, line: THINLINE, match: any(/T-?259/, /69NT40-?489/) },
  { id: 'T-257', context: CARRIER_T257_CONTEXT, line: THINLINE, match: any(/T-?257/, /69NT40-?4[45]9/) },
  { id: 'T-252', context: CARRIER_T252_CONTEXT, line: THINLINE, match: any(/T-?252/, /69NT20-?284/, /69NT40-?46[14]/) },
  // PrimeLINE
  { id: 'T-340', context: CARRIER_T340_CONTEXT, line: PRIMELINE, match: any(/T-?340/, /561-?[01]\d\d/) },
  { id: 'T-340PL', context: CARRIER_T340PL_CONTEXT, match: any(/T-?340/, /561-?[01]\d\d/, /part\s*(number|no|#)/) },
  { id: 'T-359', context: CARRIER_T359_CONTEXT, line: PRIMELINE, match: any(/T-?359/, /561-?019/, /evergreen/) },
  { id: 'T-362', context: CARRIER_T362_CONTEXT, line: PRIMELINE, match: any(/T-?362/, /561-?[25]\d\d/, /565-?\d/) },
  { id: 'T-365', context: CARRIER_T365_CONTEXT, line: PRIMELINE, match: any(/T-?365/, /561-?3\d\d/, /xtend\s*fresh/, /fuel\s*wise/, /trip\s*wise/) },
  { id: 'T-372', context: CARRIER_T372_CONTEXT, line: PRIMELINE, match: any(ML5, /T-?372/, /571-?\d/) },
  // EliteLINE
  { id: 'T-320', context: CARRIER_T320_CONTEXT, line: ELITELINE, match: any(/T-?320/, /69NT40-?551-?[01]\d\d/) },
  { id: 'T-322', context: CARRIER_T322_CONTEXT, line: ELITELINE, match: any(/T-?322/, /69NT20-?551/) },
  { id: 'T-292', context: CARRIER_T292_CONTEXT, line: ELITELINE, match: any(/T-?292/, /69NT40-?531/) },
  { id: 'T-309', context: CARRIER_T309_CONTEXT, line: ELITELINE, match: any(/T-?309/, /69NT20-?531/, /streamline/) },
  { id: 'T-327', context: CARRIER_T327_CONTEXT, line: ELITELINE, match: any(/T-?327/, /551-?4[0-2]\d/) },
  { id: 'T-342', context: CARRIER_T342_CONTEXT, match: any(/T-?342/, /e?\s*auto\s*fresh/) },
  // OptimaLINE (T-383 and T-384)
  { id: 'T-383/T-384', context: CARRIER_OPTIMALINE_CONTEXT, match: any(/optima\s*line/, ML5, /T-?38[34]/, /701-?\d/, /1234\s*yf/, /samsung/) },
  // NaturaLINE
  { id: '62-12119', context: CARRIER_NATURALINE_INSPECTION_CONTEXT, match: any(/natura\s*line/, /\bCO2\b/, /R-?744/, /62-?12119/, /69NT40-?601/) },
  // Software
  { id: '62-10629', context: CARRIER_DATALINE_CONTEXT, match: any(/data\s*line/, /62-?10629/, /interrogat/, /download(ing)?\s+(the\s+)?(data|unit)/) },
  { id: '62-12232', context: CARRIER_LYNX_FLEET_CONTEXT, match: any(/lynx/, /62-?12232/) },
  // Daikin
  { id: 'TR 13-07', context: DAIKIN_LX10F_CONTEXT, match: any(/daikin/, /LX-?10/, /decos/, /TR\s*13-?07/, /\b[FE]\d{3}\b/) },
  // Packaging equipment
  { id: 'M750', context: M750_SEALING_MACHINE_CONTEXT, match: any(/M-?750/, /seal(ing|er)\b/, /box\s*seal/, /packag/) },
];

/**
 * Builds the system prompt for a conversation.
 * Only the manuals whose model numbers or keywords appear in the user's messages are attached.
 * When nothing matches (e.g. "what does AL53 mean?"), every excerpt is attached,
 * so answer quality never drops below what it was before the selection existed.
 */
export function buildSystemPrompt(userTexts: string[]): { prompt: string; manualIds: string[] } {
  const haystack = userTexts.join('\n');
  const specific = new Set(MANUALS.filter(m => m.match.test(haystack)));
  // A product line named without a model number of that line: attach the whole line.
  const lines = new Set(MANUALS.map(m => m.line).filter((l): l is RegExp => !!l && l.test(haystack)));
  for (const line of lines) {
    const ofLine = MANUALS.filter(m => m.line === line);
    if (!ofLine.some(m => specific.has(m))) ofLine.forEach(m => specific.add(m));
  }
  let selected = MANUALS.filter(m => specific.has(m));
  if (selected.length === 0) selected = MANUALS;

  const excerpts = selected.map(m => m.context.trim()).join('\n\n');
  const prompt = `${REEFER_GURU_BASE_INSTRUCTION.trim()}\n\n**ATTACHED MANUAL EXCERPTS:**\n\n${excerpts}`;
  return { prompt, manualIds: selected.map(m => m.id) };
}
