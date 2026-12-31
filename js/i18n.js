let LANG = 'en';
// L(english, norwegian) picks the current language.
const L = (en, nb) => LANG === 'nb' ? nb : en;
const UI = {
  settings:['Settings','Innstillinger'], back:['Back','Tilbake'], learn:['Practise','Øv'], quiz:['Quiz','Quiz'], sprint:['Full speed','Full fart'], piano:['Piano','Piano'],
  learnD:['No clock. A wrong answer shows you the right one.','Uten klokke. Bommer du, får du se riktig svar.'],
  lesson:['Lesson','Leksjon'], example:['Hear an example','Hør et eksempel'], next:['Recommended next','Anbefalt neste'],
  anyOrder:['Work from the top down, or open anything you like.','Gå ovenfra og ned, eller åpne hva du vil.'],
  correct:['Correct','Riktig'], itIs:['It is','Det er'], tryIt:['Answer again to continue.','Svar en gang til for å gå videre.'], go:['Continue','Videre'],
  replay:['Play again','Spill igjen'], undo:['Undo','Angre'], check:['Check','Sjekk'],
  passed:['Passed','Bestått'], notYet:['Not passed yet','Ikke bestått ennå'], again:['Again','Igjen'], score:['Correct','Riktige'], accuracy:['Accuracy','Treff'], time:['Average time','Snittid'],
  weak:['Practise these','Øv på disse'], language:['Language','Språk'], names:['Note names','Notenavn'], sound:['Sound','Lyd'], on:['On','På'], off:['Off','Av'],
  progress:['Progress','Fremgang'], progressD:['Saved only on this device. Export it to keep a backup or move it.','Lagres bare på denne enheten. Eksporter for sikkerhetskopi eller flytting.'],
  exportFile:['Save file','Lagre fil'], copy:['Copy','Kopier'], copied:['Copied','Kopiert'], importT:['Import','Importer'],
  importD:['Choose a backup file, or paste its text here.','Velg en sikkerhetskopi, eller lim inn teksten her.'],
  imported:['Progress imported','Fremgangen er importert'], badFile:['That is not a Gehör backup','Dette er ikke en Gehör-kopi'], replace:['Tap again to replace your progress','Trykk igjen for å erstatte fremgangen'],
  tapStart:['Start','Start'], tapHere:['Tap','Tapp'], countIn:['Listen to the count-in, then tap the rhythm.','Hør innslaget, og tapp så rytmen.'],
  timing:['on time','i takt'], early:['a little early','litt tidlig'], late:['a little late','litt sent'],
  giveNote:['Hear the first note','Hør første tone'], sangIt:['I have sung it, play it','Jeg har sunget, spill den'], right:['I got it right','Jeg traff'], wrong:['I missed','Jeg bommet'],
  root:['Root','Grunntone'], type:['Type','Type'], inv:['Position','Stilling']
};
const T = k => L(...UI[k]);
