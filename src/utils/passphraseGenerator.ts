export interface PassphraseOptions {
  wordCount: number;
  capitalize: boolean;
  addNumber: boolean;
  separator?: string;
}

export const PASSPHRASE_WORDLIST = [
  'anchor','apple','atlas','badge','bamboo','basket','beacon','berry','bison','bridge',
  'brick','brook','cabin','camel','candle','canvas','canyon','cedar','cherry','cloud',
  'coral','crane','crest','daisy','delta','desert','drift','eagle','ember','falcon',
  'fern','field','flame','forest','fossil','garden','glass','grain','grove','harbor',
  'hazel','hill','honey','island','ivory','jacket','jasmine','lantern','lemon','lotus',
  'maple','marble','meadow','metal','meteor','mist','moon','moss','mountain','nectar',
  'north','ocean','olive','orbit','pearl','pepper','piano','pine','planet','plume',
  'prairie','prism','quartz','river','robin','rocket','rose','sail','seed','shadow',
  'shelf','silver','snow','solar','spark','spring','stone','storm','summit','sunset',
  'swift','table','tiger','trail','tulip','valley','violet','walnut','water','wave',
  'willow','wind','winter','wood','zenith','acorn','alpine','amber','arrow','autumn',
  'birch','blaze','breeze','brook','boulder','clover','comet','dawn','earth','ember',
  'glacier','horizon','jungle','kite','lagoon','lunar','maple','marina','nova','orange',
  'peak','petal','pixel','pond','raven','reef','ridge','river','sage','thunder'
] as const;

function getSecureCrypto(): Crypto {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi || typeof cryptoApi.getRandomValues !== 'function') {
    throw new Error('Passphrase generation requires the Web Crypto API.');
  }
  return cryptoApi;
}

function getSecureRandomInt(max: number): number {
  if (!Number.isInteger(max) || max <= 0 || max > 0x1_0000_0000) {
    throw new RangeError('Invalid passphrase word index.');
  }

  const cryptoApi = getSecureCrypto();
  const buffer = new Uint32Array(1);
  const limit = 0x1_0000_0000 - (0x1_0000_0000 % max);
  let value: number;

  do {
    cryptoApi.getRandomValues(buffer);
    value = buffer[0];
  } while (value >= limit);

  return value % max;
}

export function generatePassphrase(options: PassphraseOptions): string {
  const wordCount = Math.max(4, Math.min(6, options.wordCount));
  const separator = options.separator ?? '-';
  const words = Array.from({ length: wordCount }, () => {
    const word = PASSPHRASE_WORDLIST[getSecureRandomInt(PASSPHRASE_WORDLIST.length)];
    return options.capitalize
      ? word.charAt(0).toUpperCase() + word.slice(1)
      : word;
  });

  if (options.addNumber) {
    words.push(String(getSecureRandomInt(100)));
  }

  return words.join(separator);
}

