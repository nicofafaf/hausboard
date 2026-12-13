/**
 * Nur lokal: Testgerichte anlegen, damit die Packs-Seite belegt werden kann.
 * Die lokale Datenbank hatte keine Rezepte. Auf der Live-Datenbank läuft
 * dieses Skript nicht.
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DISHES = {
  alltag: [
    ['Spaghetti mit Tomatensauce', ['Spaghetti 500 g', 'Passierte Tomaten 1 Dose', 'Knoblauch 2 Zehen', 'Olivenöl 2 EL']],
    ['Kartoffelsuppe', ['Kartoffeln 1 kg', 'Möhren 3 Stück', 'Lauch 1 Stange', 'Brühe 1 l']],
    ['Rührei mit Schnittlauch', ['Eier 6 Stück', 'Butter 20 g', 'Schnittlauch 1 Bund']],
    ['Gemüsepfanne mit Reis', ['Reis 300 g', 'Paprika 2 Stück', 'Zucchini 1 Stück', 'Zwiebel 1 Stück']],
    ['Käsebrot am Abend', ['Brot 1 Laib', 'Gouda 200 g', 'Butter 50 g', 'Tomaten 2 Stück']],
    ['Nudeln mit Pesto', ['Nudeln 500 g', 'Basilikum 1 Bund', 'Pinienkerne 50 g', 'Parmesan 80 g']],
    ['Linseneintopf', ['Linsen 400 g', 'Karotten 4 Stück', 'Sellerie 1 Stück', 'Brühe 1 l']],
    ['Pfannkuchen', ['Mehl 300 g', 'Milch 500 ml', 'Eier 4 Stück', 'Zucker 2 EL']],
    ['Tomatensalat mit Feta', ['Tomaten 6 Stück', 'Feta 200 g', 'Zwiebel 1 Stück', 'Olivenöl 3 EL']],
    ['Kartoffeln mit Quark', ['Kartoffeln 1 kg', 'Quark 500 g', 'Schnittlauch 1 Bund']],
    ['Bohnensuppe', ['Bohnen 500 g', 'Kartoffeln 400 g', 'Speck 100 g', 'Brühe 1 l']],
    ['Apfelmus mit Zimt', ['Äpfel 1 kg', 'Zimt 1 TL', 'Zucker 3 EL']],
    ['Brotzeit mit Radieschen', ['Brot 1 Laib', 'Radieschen 1 Bund', 'Butter 50 g', 'Käse 150 g']],
    ['Milchreis', ['Milchreis 250 g', 'Milch 1 l', 'Zimt 1 TL', 'Zucker 3 EL']],
  ],
  beliebt: [
    ['Pasta mit Lachs', ['Pasta 500 g', 'Lachs 300 g', 'Sahne 200 ml', 'Dill 1 Bund']],
    ['Hähnchengeschnetzeltes', ['Hähnchen 600 g', 'Champignons 300 g', 'Sahne 200 ml', 'Reis 300 g']],
    ['Ofengemüse mit Kräutern', ['Kartoffeln 800 g', 'Möhren 4 Stück', 'Rosmarin 2 Zweige', 'Olivenöl 4 EL']],
    ['Chili sin carne', ['Kidneybohnen 2 Dosen', 'Mais 1 Dose', 'Tomaten 2 Dosen', 'Paprika 2 Stück']],
    ['Fischstäbchen mit Kartoffelpüree', ['Fischstäbchen 15 Stück', 'Kartoffeln 1 kg', 'Milch 200 ml', 'Butter 50 g']],
    ['Lasagne', ['Lasagneplatten 1 Packung', 'Hackfleisch 500 g', 'Passierte Tomaten 2 Dosen', 'Béchamel 500 ml']],
    ['Currysuppe mit Kokos', ['Kokosmilch 1 Dose', 'Currypaste 2 EL', 'Möhren 3 Stück', 'Ingwer 2 cm']],
    ['Wrap mit Hähnchen', ['Tortillas 6 Stück', 'Hähnchen 400 g', 'Salat 1 Kopf', 'Joghurt 200 g']],
    ['Risotto mit Pilzen', ['Risottoreis 300 g', 'Pilze 300 g', 'Brühe 1 l', 'Parmesan 80 g']],
    ['Griechischer Salat', ['Gurke 1 Stück', 'Tomaten 4 Stück', 'Feta 200 g', 'Oliven 100 g']],
    ['Kartoffelgratin', ['Kartoffeln 1 kg', 'Sahne 300 ml', 'Käse 150 g', 'Knoblauch 2 Zehen']],
    ['Bolognese', ['Hackfleisch 500 g', 'Tomaten 2 Dosen', 'Zwiebel 2 Stück', 'Spaghetti 500 g']],
    ['Blumenkohl mit Butterbrösel', ['Blumenkohl 1 Kopf', 'Butter 80 g', 'Semmelbrösel 50 g', 'Petersilie 1 Bund']],
    ['Quesadillas', ['Tortillas 6 Stück', 'Käse 200 g', 'Paprika 1 Stück', 'Bohnen 1 Dose']],
  ],
  besonders: [
    ['Rinderrouladen', ['Rinderrouladen 4 Stück', 'Senf 2 EL', 'Gewürzgurken 4 Stück', 'Rotwein 200 ml']],
    ['Entenbrust mit Orangen', ['Entenbrust 2 Stück', 'Orangen 3 Stück', 'Honig 2 EL', 'Rosmarin 2 Zweige']],
    ['Zwiebelkuchen', ['Mehl 400 g', 'Zwiebeln 1 kg', 'Speck 200 g', 'Sahne 200 ml']],
    ['Lammkarree', ['Lammkarree 2 Stück', 'Thymian 1 Bund', 'Knoblauch 4 Zehen', 'Olivenöl 3 EL']],
    ['Kürbissuppe mit Ingwer', ['Kürbis 1 Stück', 'Ingwer 3 cm', 'Kokosmilch 1 Dose', 'Brühe 500 ml']],
    ['Forelle Müllerin', ['Forelle 2 Stück', 'Mehl 100 g', 'Butter 80 g', 'Zitrone 1 Stück']],
    ['Rindergulasch', ['Rindfleisch 1 kg', 'Zwiebeln 500 g', 'Paprikapulver 2 EL', 'Brühe 500 ml']],
    ['Rosenkohl mit Maronen', ['Rosenkohl 800 g', 'Maronen 300 g', 'Butter 60 g', 'Muskat 1 Prise']],
    ['PilzrahmSchnitzel', ['Schnitzel 4 Stück', 'Pilze 400 g', 'Sahne 200 ml', 'Zwiebel 1 Stück']],
    ['Gemüselasagne', ['Lasagneplatten 1 Packung', 'Zucchini 2 Stück', 'Aubergine 1 Stück', 'Béchamel 500 ml']],
    ['Schweinebraten', ['Schweinebraten 1,5 kg', 'Kümmel 1 TL', 'Bier 300 ml', 'Zwiebeln 2 Stück']],
    ['Rhabarberkuchen', ['Rhabarber 800 g', 'Mehl 300 g', 'Butter 200 g', 'Zucker 200 g']],
    ['Glasierte Möhren', ['Möhren 800 g', 'Butter 60 g', 'Honig 2 EL', 'Petersilie 1 Bund']],
    ['Kartoffelsalat mit Würstchen', ['Kartoffeln 1 kg', 'Würstchen 6 Stück', 'Gurken 4 Stück', 'Mayonnaise 200 g']],
  ],
  festessen: [
    ['Gänsebraten', ['Gans 5 kg', 'Äpfel 4 Stück', 'Zwiebeln 3 Stück', 'Rotkohl 1 kg']],
    ['Weihnachtskarpfen', ['Karpfen 2 kg', 'Zitrone 2 Stück', 'Butter 100 g', 'Petersilie 1 Bund']],
    ['Rinderfilet im Blätterteig', ['Rinderfilet 800 g', 'Blätterteig 1 Packung', 'Champignons 300 g', 'Senf 2 EL']],
    ['Wildschweinbraten', ['Wildschwein 2 kg', 'Wacholderbeeren 10 Stück', 'Rotwein 500 ml', 'Preiselbeeren 200 g']],
    ['Lammkeule', ['Lammkeule 2 kg', 'Rosmarin 4 Zweige', 'Knoblauch 6 Zehen', 'Olivenöl 5 EL']],
    ['Ente mit Rotkohl', ['Ente 3 kg', 'Rotkohl 1,5 kg', 'Orangen 2 Stück', 'Kartoffeln 1 kg']],
    ['Festtagsbraten', ['Rinderschulter 2 kg', 'Wurzelgemüse 500 g', 'Rotwein 500 ml', 'Lorbeer 3 Blätter']],
    ['Königsberger Klopse', ['Hackfleisch 600 g', 'Kapern 50 g', 'Sahne 200 ml', 'Kartoffeln 1 kg']],
    ['Fondue', ['Käse 800 g', 'Weißwein 300 ml', 'Brot 1 Laib', 'Kirschwasser 2 cl']],
    ['Raclette', ['Raclettekäse 1 kg', 'Kartoffeln 1,5 kg', 'Gurken 4 Stück', 'Silberzwiebeln 200 g']],
    ['Gans mit Klößen', ['Gans 4 kg', 'Kartoffeln 2 kg', 'Mehl 300 g', 'Semmel 4 Stück']],
    ['Putenbraten', ['Putenbraten 2 kg', 'Speck 200 g', 'Äpfel 3 Stück', 'Brühe 500 ml']],
    ['Festessen-Rinderbraten', ['Rinderbraten 2 kg', 'Zwiebeln 4 Stück', 'Rotwein 400 ml', 'Thymian 1 Bund']],
    ['Goldbrasse im Ofen', ['Goldbrasse 1 Stück', 'Zitrone 2 Stück', 'Fenchel 2 Stück', 'Olivenöl 4 EL']],
  ],
};

const PROFILE = {
  alltag: { box: 1, time: 12, cost: 90, tags: '', group: 'Alltag' },
  beliebt: { box: 2, time: 20, cost: 150, tags: '', group: 'Pasta' },
  besonders: { box: 3, time: 30, cost: 200, tags: 'sonntag', group: 'Ofen' },
  festessen: { box: 4, time: 45, cost: 300, tags: '', group: 'Braten' },
};

const run = async () => {
  let count = 0;
  for (const [stage, dishes] of Object.entries(DISHES)) {
    const profile = PROFILE[stage];
    for (const [name, ingredients] of dishes) {
      const id = `q-${stage}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
      await prisma.recipe.upsert({
        where: { id },
        create: {
          id,
          box: profile.box,
          group: profile.group,
          name,
          timeMinutes: profile.time,
          costCents: profile.cost,
          tags: profile.tags,
          normal: '',
          lowCarb: '',
          keto: '',
          hint: '',
          ingredients: {
            create: ingredients.map((raw, index) => {
              const parts = raw.match(/^(.*?)\s+([\d.,]+)\s*(.*)$/);
              return {
                name: parts ? parts[1] : raw,
                amount: parts ? Number(parts[2].replace(',', '.')) : null,
                unit: parts && parts[3] ? parts[3] : null,
                quantityText: parts ? `${parts[2]} ${parts[3] ?? ''}`.trim() : null,
                raw,
                sortOrder: index,
              };
            }),
          },
        },
        update: {},
      });
      count += 1;
    }
  }
  console.log('gerichte', count);
  await prisma.$disconnect();
};

run().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
