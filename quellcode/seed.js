// Beispieldaten für den ersten Start. Können in der Oberfläche gelöscht werden.
const crypto = require('crypto');
module.exports = () => {
  const P = (nr, name, kunde, ort, pl, start, end, color, progress, status, team, ms, note) =>
    ({ uid: crypto.randomUUID(), nr, name, kunde, ort, pl, start, end, color, progress, status, team, ms: ms.map(([d, t]) => ({ d, t })), note });
  const projects = [
    P('P-2611','Neubau Lagerhalle Weber','Weber Logistik GmbH','Neuss, Hafenstr. 12','M. Schulz','2026-10-26','2026-12-18','#3b82f6',45,'läuft',['T. Becker','L. Hoffmann','S. Yilmaz'],[['2026-11-13','Rohbau-Abnahme'],['2026-12-11','Inbetriebnahme Elektro']],'Kran ab KW 47 verfügbar'),
    P('P-2614','Sanierung Schule Nord','Stadt Düsseldorf','Düsseldorf, Nordstr. 5','C. Braun','2026-11-02','2026-12-04','#22c55e',30,'läuft',['K. Wagner','A. Neumann'],[['2026-11-20','Zwischenabnahme']],'Arbeiten nur vormittags (Schulbetrieb)'),
    P('P-2618','Steuerung Pumpstation','Stadtwerke Ratingen','Ratingen, Am Wasserwerk 3','M. Schulz','2026-11-09','2026-11-27','#f59e0b',20,'läuft',['S. Yilmaz','D. Richter'],[['2026-11-25','FAT Steuerung']],'Schaltschrank-Lieferung 16.11.'),
    P('P-2620','Retrofit Linie 3','Brandt Kunststoffe AG','Krefeld, Industriering 40','C. Braun','2026-11-16','2026-12-23','#a855f7',0,'geplant',['L. Hoffmann','K. Wagner'],[['2026-11-16','Kick-off vor Ort'],['2026-12-21','SAT']],'Stillstand Linie 3 nur KW 49–51'),
    P('P-2622','Bürogebäude Hafen','Rheinblick Immobilien','Düsseldorf, Speditionstr. 9','M. Schulz','2026-10-19','2026-11-20','#ec4899',80,'kritisch',['T. Becker','A. Neumann'],[['2026-11-20','Übergabe']],'Verzug 3 Tage – Material fehlt'),
    P('P-2625','Modernisierung Klinikum','Klinikum West','Mönchengladbach, Parkweg 1','C. Braun','2026-11-23','2026-12-11','#14b8a6',0,'geplant',['S. Yilmaz','A. Neumann'],[['2026-12-11','Abnahme TÜV']],'Hygieneunterweisung erforderlich'),
    P('P-2627','Kälteanlage Molkerei','Molkerei Lindenhof','Viersen, Lindenallee 22','M. Schulz','2026-11-30','2026-12-31','#ef4444',0,'geplant',['T. Becker','K. Wagner'],[],'Angebot angenommen 04.11.'),
  ];
  const S = (nr, art, kunde, ort, tech, date, days, prio) => ({ uid: crypto.randomUUID(), nr, art, kunde, ort, tech, date, days, prio, projekt: '', note: '' });
  const services = [
    S('S-1038','Wartung','Bäckerei Hansen','Neuss, Marktplatz 2','J. Krämer','2026-11-03',1,'normal'),
    S('S-1040','Störungsbehebung','Autohaus Mertens','Kaarst, Ringstr. 77','M. Özdemir','2026-11-05',1,'hoch'),
    S('S-1041','Störungsbehebung','Stadtwerke Mettmann','Mettmann, Talstr. 10','J. Krämer','2026-11-11',1,'hoch'),
    S('S-1042','Prüfung DGUV V3','Druckerei Färber','Düsseldorf, Kölner Str. 3','D. Richter','2026-11-12',2,'normal'),
    S('S-1043','Wartung','Hotel Rheinterrasse','Düsseldorf, Rheinufer 8','M. Özdemir','2026-11-13',1,'normal'),
    S('S-1045','Inbetriebnahme','Fitness Arena','Meerbusch, Sportweg 1','J. Krämer','2026-11-17',2,'normal'),
    S('S-1046','Notdienst','Supermarkt Kolbe','Neuss, Hauptstr. 140','M. Özdemir','2026-11-19',1,'hoch'),
    S('S-1047','Wartung','Weber Logistik GmbH','Neuss, Hafenstr. 12','D. Richter','2026-11-24',1,'normal'),
    S('S-1049','Prüfung DGUV V3','Kita Sonnenschein','Ratingen, Blumenweg 4','J. Krämer','2026-11-26',1,'normal'),
    S('S-1050','Wartung','Klinikum West','Mönchengladbach, Parkweg 1','M. Özdemir','2026-12-01',2,'normal'),
    S('S-1052','Störungsbehebung','Brauhaus Schumacher','Düsseldorf, Oststr. 123','D. Richter','2026-12-03',1,'hoch'),
    S('S-1053','Wartung','Autohaus Mertens','Kaarst, Ringstr. 77','J. Krämer','2026-12-08',1,'normal'),
  ];
  const A = (person, art, start, end, note = '') => ({ uid: crypto.randomUUID(), person, art, start, end, note });
  const absences = [
    A('L. Hoffmann', 'Urlaub', '2026-11-30', '2026-12-02'),
    A('A. Neumann', 'Schulung', '2026-11-23', '2026-11-24', 'Elektrofachkraft-Unterweisung'),
    A('J. Krämer', 'Urlaub', '2026-11-25', '2026-11-27'),
    A('M. Özdemir', 'Urlaub', '2026-12-07', '2026-12-09'),
    A('T. Becker', 'Urlaub', '2026-12-21', '2027-01-01', 'Weihnachtsurlaub'),
    A('C. Braun', 'Überstundenabbau', '2026-11-13', '2026-11-13'),
  ];
  const employees = ['M. Schulz', 'C. Braun', 'T. Becker', 'L. Hoffmann', 'S. Yilmaz', 'K. Wagner', 'A. Neumann', 'J. Krämer', 'D. Richter', 'M. Özdemir'];
  return { version: 1, techs: ['J. Krämer', 'D. Richter', 'M. Özdemir'], employees, projects, services, absences };
};
