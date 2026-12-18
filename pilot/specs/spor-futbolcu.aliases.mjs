// Proposed aliases for the existing spor-futbolcu answers. NOTHING here is applied to the
// bank; the matcher lab only tries them in memory.
//
// group: 'safe'    — documented name or unique short form, no collision found
//        'verify'  — plausible, but the source or the usage must be confirmed first
//        'reject'  — should not be added (ambiguous, generic word, or inappropriate)
// source: where the spelling comes from. "editor knowledge" = not in Wikidata; it comes
// from the reviewer's (or my) knowledge and must be checked before use.

export const ALIAS_PROPOSALS = [
  // Full / registered names (Wikidata Turkish aliases)
  { answer: 'Ümit Davala', alias: 'Ümit Aydın Davala', group: 'safe', kind: 'full name', source: 'Wikidata alias' },
  { answer: 'Hasan Şaş', alias: 'Hasan Gökhan Şaş', group: 'safe', kind: 'full name', source: 'Wikidata alias' },
  { answer: 'Oğuz Çetin', alias: 'Ahmet Oğuz Çetin', group: 'safe', kind: 'full name', source: 'Wikidata alias' },
  { answer: 'Ferdi Kadıoğlu', alias: 'Ferdi Erenay Kadıoğlu', group: 'safe', kind: 'full name', source: 'Wikidata alias' },
  { answer: 'Kerem Aktürkoğlu', alias: 'Muhammed Kerem Aktürkoğlu', group: 'safe', kind: 'full name', source: 'Wikidata alias' },
  { answer: 'Zeki Rıza Sporel', alias: 'Mehmed Zeki Sporel', group: 'safe', kind: 'full name', source: 'Wikidata alias' },
  { answer: 'Lefter Küçükandonyadis', alias: 'Küçükandonyadis', group: 'safe', kind: 'surname', source: 'part of the answer' },

  // Single names, unique among the known men's internationals
  { answer: 'Rüştü Reçber', alias: 'Rüştü', group: 'safe', kind: 'single name', source: 'part of the answer' },
  { answer: 'Tugay Kerimoğlu', alias: 'Tugay', group: 'safe', kind: 'single name', source: 'part of the answer' },
  { answer: 'Alpay Özalan', alias: 'Alpay', group: 'safe', kind: 'single name', source: 'part of the answer' },
  { answer: 'Tanju Çolak', alias: 'Tanju', group: 'safe', kind: 'single name', source: 'part of the answer' },
  { answer: 'Feyyaz Uçar', alias: 'Feyyaz', group: 'safe', kind: 'single name', source: 'part of the answer' },
  { answer: 'Sergen Yalçın', alias: 'Sergen', group: 'safe', kind: 'single name', source: 'part of the answer' },
  { answer: 'Gökdeniz Karadeniz', alias: 'Gökdeniz', group: 'safe', kind: 'single name', source: 'part of the answer' },
  { answer: 'Merih Demiral', alias: 'Merih', group: 'safe', kind: 'single name', source: 'part of the answer' },
  { answer: 'Hakan Çalhanoğlu', alias: 'Çalhanoğlu', group: 'safe', kind: 'surname', source: 'part of the answer' },

  // Plausible, needs confirmation
  { answer: 'Zeki Rıza Sporel', alias: 'Zeki Rıza', group: 'verify', kind: 'short form', source: 'editor knowledge' },
  { answer: 'Can Bartu', alias: 'Sinyor Bartu', group: 'verify', kind: 'nickname', source: 'Wikidata alias' },
  { answer: 'Metin Oktay', alias: 'Taçsız Kral', group: 'verify', kind: 'nickname', source: 'editor knowledge' },
  { answer: 'Lefter Küçükandonyadis', alias: 'Ordinaryüs', group: 'verify', kind: 'nickname', source: 'editor knowledge' },
  { answer: 'Turgay Şeren', alias: 'Berlin Panteri', group: 'verify', kind: 'nickname', source: 'editor knowledge' },
  { answer: 'Hakan Şükür', alias: 'Bursa Boğası', group: 'verify', kind: 'nickname', source: 'editor knowledge' },
  { answer: 'Metin Tekin', alias: 'Sarı Fırtına', group: 'verify', kind: 'nickname', source: 'Wikidata alias' },
  { answer: 'Fatih Terim', alias: 'İmparator', group: 'verify', kind: 'nickname', source: 'Wikidata alias' },
  { answer: 'Oğuzhan Özyakup', alias: 'Ozzy', group: 'verify', kind: 'nickname', source: 'Wikidata alias' },
  { answer: 'Rıdvan Dilmen', alias: 'Şeytan', group: 'verify', kind: 'nickname', source: 'Wikidata alias' },

  // Should not be added
  { answer: 'Hakan Şükür', alias: 'Kral', group: 'reject', kind: 'nickname', source: 'editor knowledge' },
  { answer: 'Fatih Terim', alias: 'Samantha', group: 'reject', kind: 'nickname', source: 'Wikidata alias' },
  { answer: 'Arda Turan', alias: 'Arda', group: 'reject', kind: 'single name', source: 'part of the answer' },
  { answer: 'Hakan Şükür', alias: 'Hakan', group: 'reject', kind: 'single name', source: 'part of the answer' },
  { answer: 'Metin Oktay', alias: 'Metin', group: 'reject', kind: 'single name', source: 'part of the answer' },
  { answer: 'Hamit Altıntop', alias: 'Altıntop', group: 'reject', kind: 'surname', source: 'part of the answer' },
  { answer: 'Emre Belözoğlu', alias: 'Emre', group: 'reject', kind: 'single name', source: 'part of the answer' },
  { answer: 'Volkan Demirel', alias: 'Volkan', group: 'reject', kind: 'single name', source: 'part of the answer' },
  { answer: 'Volkan Demirel', alias: 'Demirel', group: 'reject', kind: 'surname', source: 'part of the answer' },
  { answer: 'Nihat Kahveci', alias: 'Nihat', group: 'reject', kind: 'single name', source: 'part of the answer' },
  { answer: 'Tuncay Şanlı', alias: 'Tuncay', group: 'reject', kind: 'single name', source: 'part of the answer' },
  { answer: 'Bülent Korkmaz', alias: 'Bülent', group: 'reject', kind: 'single name', source: 'part of the answer' },
  { answer: 'Kenan Yıldız', alias: 'Kenan', group: 'reject', kind: 'single name', source: 'part of the answer' },
  { answer: 'Fatih Terim', alias: 'Terim', group: 'reject', kind: 'surname', source: 'part of the answer' },
  { answer: 'Selçuk İnan', alias: 'Selçuk', group: 'reject', kind: 'single name', source: 'part of the answer' },
  { answer: 'Burak Yılmaz', alias: 'Burak', group: 'reject', kind: 'single name', source: 'part of the answer' },
];

/** Why each alias is in its group: evidence and the main ambiguity (Turkish, for the report). */
export const ALIAS_NOTES = {
  'Ümit Aydın Davala': ['Wikidata’daki Türkçe ad', 'Yok: tam ad, tek kişi'],
  'Hasan Gökhan Şaş': ['Wikidata’daki Türkçe ad', 'Yok'],
  'Ahmet Oğuz Çetin': ['Wikidata’daki Türkçe ad', 'Yok'],
  'Ferdi Erenay Kadıoğlu': ['Wikidata’daki Türkçe ad', 'Yok'],
  'Muhammed Kerem Aktürkoğlu': ['Wikidata’daki Türkçe ad', 'Yok'],
  'Mehmed Zeki Sporel': ['Wikidata’daki Türkçe ad', 'Yok; eski yazım, az kullanılır'],
  'Küçükandonyadis': ['Cevabın soyadı; bilinen milli oyuncular arasında tekil', 'Yok; yazması zor'],
  'Rüştü': ['Cevabın adı; bilinen 768 milli oyuncu arasında tekil', 'Düşük: başka ünlü Rüştü yok gibi'],
  'Tugay': ['Cevabın adı; tekil', 'Düşük'],
  'Alpay': ['Cevabın adı; tekil', 'Düşük'],
  'Tanju': ['Cevabın adı; tekil', 'Düşük'],
  'Feyyaz': ['Cevabın adı; tekil', 'Düşük'],
  'Sergen': ['Cevabın adı; tekil', 'Düşük'],
  'Gökdeniz': ['Cevabın adı; tekil', 'Düşük'],
  'Merih': ['Cevabın adı; tekil', 'Düşük: yaygın bir ad değil'],
  'Çalhanoğlu': ['Cevabın soyadı; tekil', 'Düşük'],
  'Zeki Rıza': ['Yaygın kısa kullanım (Wikidata’da yok)', 'Düşük; kaynakla doğrulayın'],
  'Sinyor Bartu': ['Wikidata takma adı', 'Düşük; ne kadar bilindiği belirsiz'],
  'Taçsız Kral': ['Editör bilgisi (Wikidata’da yok)', 'Düşük; kaynakla doğrulayın'],
  'Ordinaryüs': ['Editör bilgisi (Wikidata’da yok)', 'Düşük; kaynakla doğrulayın'],
  'Berlin Panteri': ['Editör bilgisi (Wikidata’da yok)', 'Düşük; kaynakla doğrulayın'],
  'Bursa Boğası': ['Editör bilgisi (Wikidata’da yok)', 'Orta: emin değilim; kaynakla doğrulayın'],
  'Sarı Fırtına': ['Wikidata takma adı', 'Orta: başka oyunculara ya da kulüplere de denmiş olabilir'],
  'İmparator': ['Wikidata takma adı', 'Teknik direktörlük döneminden; “futbolcu” sorusu için kapsam kararı'],
  'Ozzy': ['Wikidata takma adı', 'Yabancı kullanım; Türkçede az bilinir'],
  'Şeytan': ['Wikidata takma adı', 'Genel kelime; oyuncu başka birini kastedebilir'],
  'Kral': ['Editör bilgisi', 'Genel kelime; birden fazla futbolcuya deniyor'],
  'Samantha': ['Wikidata takma adı', 'Alaycı/aşağılayıcı; oyunda yer almamalı'],
  'Arda': ['Cevabın adı', 'Bankada iki Arda: Turan, Güler'],
  'Hakan': ['Cevabın adı', 'Bankada iki Hakan; havuzda 8 kişi daha'],
  'Metin': ['Cevabın adı', 'Bankada iki Metin: Oktay, Tekin'],
  'Altıntop': ['Cevabın soyadı', 'Hamit ve Halil Altıntop'],
  'Emre': ['Cevabın adı', 'Havuzda 8 Emre daha'],
  'Volkan': ['Cevabın adı', 'Havuzda 7 Volkan daha'],
  'Demirel': ['Cevabın soyadı; futbolcular arasında tekil', 'Süleyman Demirel gibi başka ünlüler'],
  'Nihat': ['Cevabın adı', 'Havuzda 3 Nihat daha'],
  'Tuncay': ['Cevabın adı', 'Havuzda 5 Tuncay daha'],
  'Bülent': ['Cevabın adı', 'Havuzda 8 Bülent daha'],
  'Kenan': ['Cevabın adı', 'Havuzda Kenan Karaman ve Kenan Yelek'],
  'Terim': ['Cevabın soyadı; futbolcular arasında tekil', 'Sıradan bir kelime'],
  'Selçuk': ['Cevabın adı', 'Oyunda İzmir’in ilçesi olarak biliniyor'],
  'Burak': ['Cevabın adı; futbolcular arasında tekil', 'Çok yaygın bir ad; başka ünlü Buraklar'],
};
