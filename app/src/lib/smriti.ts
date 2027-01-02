import type { SmritiKey } from './api';

/** The four categories, in the order ICCR wants them shown (same keys as Issue::SMRITI on the server). */
export const SMRITI: { key: SmritiKey; hi: string; en: string }[] = [
  { key: 'pravasi_kalam', hi: 'प्रवासी की क़लम से', en: 'Pravasi Ke Kalam Se' },
  { key: 'atal_kavita', hi: 'अटल बिहारी वाजपेयी जी की कविताओं का पुनर्मुद्रण', en: 'Atal Bihari Vajpayee Ji Ki Kavitaon Ka Punarmudran' },
  { key: 'videshi_kalam', hi: 'विदेशी क़लम से', en: 'Videshi Kalam Se' },
  { key: 'videshi_nanhi_kalam', hi: 'विदेशी नन्ही क़लम से', en: 'Videshi Nanhi Kalam Se' },
];
