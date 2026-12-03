# Inventory

Everything placed in the city, found by going through every `scene.add` in `src/main.js`,
`src/explosions.js` and `src/rockets.js`, each thing with its number in the catalog
(`src/catalog.js`): L landmarks, P people, A animals, V vehicles, numbered from 01; a thing with
more copies in the city numbers them after a dash (L01-01, L01-02, …). The showroom
(`src/showroom.js`) shows every number, the things of the city themselves; it leaves out the ground
and city, the effects and what belongs to its building or place (no number below). Anything new
placed in the city gets a number too.

## Ground and city

| What                                                                         | Where                | File                                      |
| ---------------------------------------------------------------------------- | -------------------- | ----------------------------------------- |
| Terrain, water on the Rhine, map or aerial photo as ground                   | whole area           | `terrain.js`, `ground.js`, `groundmap.js` |
| Buildings with drawn facades, blown up and rebuilt                           | whole area           | `buildings.js`, `facade.js`               |
| Bridges, the Käppelijoch on the Mittlere Brücke                              | Rhine                | `main.js`                                 |
| The passage under the Mittlere Brücke's Kleinbasel end                       | Unterer Rheinweg     | `passage.js`                              |
| Rails on the ground and the decks                                            | tram and train lines | `rails.js`                                |
| Trees (single and from the photo's crowns), none at UNTREED and by fountains | whole area           | `trees.js`, `main.js`                     |
| Sky, sun, day and night                                                      |                      | `sky.js`, `daylight.js`                   |
| Names of quarters, towns and landmarks                                       | whole area           | `main.js`                                 |
| Street map (menu): on the terrain, the roofs as the buildings                | whole area           | `streetmap.js`, `main.js`                 |

## Landmarks and decorations

| Id       | What                                      | Where                 | File                                          |
| -------- | ----------------------------------------- | --------------------- | --------------------------------------------- |
| L01      | 30 Basiliskbrunnen                        | all over the city     | `fountains.js`, `catalog.js`, `sites-data.js` |
| L02, L03 | Tower cranes, with a peak or flat         | building sites        | `crane.js`, `catalog.js`                      |
| L04      | Tetrahedron in the three countries' flags | Dreiländereck         | `tripoint.js`, `catalog.js`                   |
|          | St. Jakob-Park in FC Basel's colors       | St. Jakob             | `main.js`                                     |
|          | Roche's buildings, a green roof gray      | Roche site            | `main.js`                                     |
|          | Basel SBB: platform roofs, front, clocks  | Basel SBB             | `main.js`, `station.js`, `clocks.js`          |
|          | Badischer Bahnhof's platform roofs        | Badischer Bahnhof     | `main.js`                                     |
|          | Fire station: gray, gates, name           | WGS84 47.5562, 7.5824 | `firestation.js`                              |
|          | Rainbow flags on the Münster's towers     | Münster               | `pride.js`                                    |
|          | Elisabethenkirche in rainbow stripes      | Elisabethenkirche     | `main.js`, `pride.js`                         |
|          | Red obstruction lights by night           | high buildings        | `beacons.js`, `obstacles-data.js`             |
|          | St. Jakob-Park's pitch lit by night       | St. Jakob             | `floodlight.js`, `main.js`                    |
|          | Golden lights by night, flags by day      | Mittlere Brücke       | `bridgelights.js`, `main.js`                  |
|          | A building with old-town windows          |                       | `main.js`, `facade.js`                        |
|          | Novartis Pavillon's light show and ticker | Novartis Campus       | `pavilion.js`, `main.js`                      |
|          | "PUMA" mown into a lawn                   | Erlenmatt             | `lawn.js`                                     |
|          | Graffiti (FCB pieces and tags)            | GRAFFITI list         | `graffiti.js`                                 |
|          | Whole cars and whole trams                | City                  | `graffiti.js`, `movers.js`                    |

## People

| Id       | What                                                                                                                                           | Where                              | File                        |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | --------------------------- |
| P01      | A girl on her pink bike, her sister on a tricycle                                                                                              | Erlenmatt                          | `bike.js`, `catalog.js`     |
| P02, P03 | Cyclists and e-scooter riders                                                                                                                  | Kleinbasel bank                    | `runners.js`                |
| P04      | Pedestrians in parties: alone, two, three, with a child (beside or on the shoulders), pram, buggy, dog, wheelchair (alone or pushed), crutches | inner city, Zoo Basel, Lange Erlen | `walkers.js`                |
| P05      | Sex workers in a lane                                                                                                                          | Kleinbasel                         | `catalog.js` (WOMEN)        |
| P06      | Black men, each in other clothes                                                                                                               | Kleinbasel                         | `catalog.js` (MEN)          |
| P07, P08 | Four friends dancing on each Roche tower                                                                                                       | Roche towers                       | `catalog.js`                |
| P09      | Women sunbathing on towels, a yoga row and dancing friends, some on towels                                                                     | around LV95 2610515, 1268548       | `catalog.js`                |
| P10      | A Fasnacht clique: drum major, pipers, drummers                                                                                                | Marktplatz                         | `fasnacht.js`, `catalog.js` |
| P11      | The old man in a cap feeding the swans                                                                                                         | Rhine bank, St. Johann             | `catalog.js`                |
| P12      | Rhine swimmers and joggers with dry bags                                                                                                       | Rheinweg round                     | `swimmers.js`               |
| P13      | Football training: teams, goalkeepers, coaches, a throwing drill                                                                               | St. Jakob-Park's pitch             | `football.js`, `catalog.js` |

## Animals

| Id      | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Where                            | File                                          |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | --------------------------------------------- |
| A01–A79 | Elephants, rhinos, giraffes, hippos, zebras, seals, flamingos, boars, donkeys, goats, penguins, ducks, lions, bison, reindeer, sable antelopes, wild asses, pelicans, okapis, llamas, kangaroos, peacocks, lesser kudus, ponies, zebus, cheetahs, ostriches, mouflons, peacock goats, heath sheep, storks, gorillas, wild dogs, pygmy hippos, snow leopards, king penguins, chimpanzees, ruffed lemurs, orang-utans, macaques, bald ibises, woolly monkeys, otters, minipigs, nutrias, squirrel monkeys, ground hornbills, ring-tailed lemurs, muntjacs, chickens, keas, porcupines, ursons, meerkats | Zoo Basel                        | `zoo.js`, `zookinds.js`, `catalog.js`         |
| A01–A79 | A crocodile                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Merian Gärten                    | `zoo.js`, `catalog.js`                        |
| A01–A79 | Deer, boars, donkeys, chamois, goats, foxes, monkeys, swans, ducks, geese, wildcat, lynx, howling wolf, wolf, wisents, ponies, striped goats, woolly pigs, jays, pheasants, chickens, rabbits, guinea pigs, frogs, lizards, eagle owl                                                                                                                                                                                                                                                                                                                                                                 | Lange Erlen                      | `zoo.js`, `zookinds.js`, `catalog.js`         |
| A01–A79 | Albino roe deer, roaming freely                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | woods of the Lange Erlen         | `zoo.js`, `catalog.js`                        |
| A01–A79 | Gray herons, a great egret, cormorants (one drying its wings)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | not in the city yet              | `zoo.js`, `catalog.js`                        |
| A80     | Unicorn                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Kannenfeldpark                   | `unicorn.js`, `catalog.js`                    |
| A81     | 12 flocks of birds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | bridges, parks, squares          | `birds.js`, `catalog.js`                      |
| A82     | Gulls and crows sitting, startled by the pulley or oneself                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | ferries' cables, Mittlere Brücke | `perched.js`, `ferries.js`, `bridgelights.js` |
| A83     | The basilisk, flown as a plane                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Wettsteinbrücke, Grossbasel end  | `basilisk.js`, `catalog.js`                   |
| A84     | Dinosaur                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Merian Gärten                    | `dino.js`, `catalog.js`                       |
| A85     | Whale families among the ships                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Rhine                            | `ships.js`                                    |
| A86     | The sea serpent                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Rhine before the Roche towers    | `serpent.js`, `catalog.js`                    |
| P11     | A swan family, fed by the old man                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Rhine bank, St. Johann           | `zoo.js` (createSwans)                        |
| P12     | Swan families beside the Rhine swimmers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Rheinweg round                   | `swimmers.js`                                 |

## Vehicles

| Id                     | What                                                                  | Where                           | File                          |
| ---------------------- | --------------------------------------------------------------------- | ------------------------------- | ----------------------------- |
| V01, V02               | Motorcycles (one poison green)                                        | Claraplatz                      | `motorcycle.js`, `catalog.js` |
| V03                    | A quad                                                                | Claraplatz                      | `quad.js`, `catalog.js`       |
| V04                    | Cargo bike with a family                                              | by the St. Johann ferry         | `cargobike.js`, `catalog.js`  |
| V05                    | Cat Car                                                               | Kaserne                         | `catcar.js`, `catalog.js`     |
| V06                    | Traxxas XRT                                                           | St. Johanns-Park                | `xrt.js`, `catalog.js`        |
| V07–V10, V14, V15, V18 | Road vehicles: cars, SUVs, sports cars, vans, lorries, tippers, buses | roads                           | `movers.js`, `vehicles.js`    |
| V11, V12               | Police vans (one unmarked)                                            | St. Johann, Klybeck, Claraplatz | `police.js`, `catalog.js`     |
| V13                    | Ambulance                                                             | WGS84 47.5613, 7.5854           | `ambulance.js`, `catalog.js`  |
| V16                    | Turntable ladder fire truck                                           | fire station                    | `firetruck.js`, `catalog.js`  |
| V17                    | Tank                                                                  | Kaserne                         | `tank.js`, `catalog.js`       |
| V19, V20               | Articulated buses, line 50's double-articulated ones                  | roads                           | `movers.js`, `vehicles.js`    |
| V21, V22               | Rega H145 and AW109 on helipads                                       | Universitätsspital roof         | `rega.js`, `catalog.js`       |
| V23                    | Yellow attack helicopter, circling                                    | round the taller Roche tower    | `aircraft.js`, `catalog.js`   |
| V24                    | Drone                                                                 | over the Münster's roof         | `drone.js`, `catalog.js`      |
| V25                    | Fighter jet                                                           | BIZ tower roof                  | `jet.js`, `catalog.js`        |
| V26                    | UFO                                                                   | Novartis Campus                 | `ufo.js`, `catalog.js`        |
| V27                    | Two airliners, circling                                               | over the city                   | `aircraft.js`, `catalog.js`   |
| V28                    | Police speedboat                                                      | Rhine                           | `boats.js`, `catalog.js`      |
| V29, V33–V35           | Ships: tankers, container ships, passenger ships, speedboats          | Rhine                           | `ships.js`                    |
| V30                    | Traxxas DCB M41 and its crew                                          | Rhine off the Novartis Campus   | `m41.js`, `catalog.js`        |
| V31                    | The four ferries                                                      | Rhine                           | `ferries.js`, `sites-data.js` |
| V32                    | Fireboat                                                              | Rhine                           | `boats.js`, `catalog.js`      |
| V36, V37               | Trams                                                                 | tram lines                      | `movers.js`, `vehicles.js`    |
| V38, V39               | Trains: S-Bahn, freight                                               | rail lines                      | `movers.js`, `vehicles.js`    |

## Effects

| What                                        | File            |
| ------------------------------------------- | --------------- |
| Explosions, scorch marks, falling buildings | `explosions.js` |
| Rockets, missiles, shells                   | `rockets.js`    |
| Splashes round wheels on the Rhine          | `splash.js`     |

## Every number

Each number names one thing, in the showroom on its place; `npm run inventory` checks this list and
the numbers above against the catalog. They follow the order in `catalog.js` (NUMBERED), which is
the showroom's: in each zone the shallow in front, the deep and tall behind, what belongs together
side by side; a change there renumbers them, so this list goes with it.

In the showroom, Pin pins where a thing is in the city, if it keeps to places; "Pin all" pins all
at once, "Unpin all" takes them away.

| Number | Thing                                                    |
| ------ | -------------------------------------------------------- |
| L01    | Basiliskbrunnen                                          |
| L02    | Tower crane with a peak                                  |
| L03    | Tower crane, flat                                        |
| L04    | Dreiländereck                                            |
| P01    | Girl on a bike and her sister                            |
| P02    | Cyclists                                                 |
| P03    | Scooters                                                 |
| P04    | Pedestrians                                              |
| P05    | Women in Kleinbasel (all 16)                             |
| P06    | Men in Kleinbasel (all 30)                               |
| P07    | Friends dancing on Roche Bau 1 (other looks)             |
| P08    | Friends dancing on Roche Bau 2                           |
| P09    | Sunbathing, yoga and dancing                             |
| P10    | Fasnacht clique                                          |
| P11    | Old man feeding swans                                    |
| P12    | Rhine swimmers (with swans)                              |
| P13    | Football training                                        |
| A01    | Elephants                                                |
| A02    | Rhinos                                                   |
| A03    | Giraffes                                                 |
| A04    | Hippos                                                   |
| A05    | Zebras                                                   |
| A06    | Seals                                                    |
| A07    | Deer (twice in the city)                                 |
| A08    | Flamingos                                                |
| A09    | Boars (twice in the city)                                |
| A10    | Donkeys (twice in the city)                              |
| A11    | Chamois                                                  |
| A12    | Goats (three times in the city)                          |
| A13    | Foxes                                                    |
| A14    | Crocodile                                                |
| A15    | Monkeys                                                  |
| A16    | Penguins                                                 |
| A17    | Swans (twice in the city)                                |
| A18    | Ducks (three times in the city)                          |
| A19    | Geese                                                    |
| A20    | Wildcat                                                  |
| A21    | Lynx                                                     |
| A22    | Howling wolf (twice in the city)                         |
| A23    | Wolf (four times in the city)                            |
| A24    | Wisents (twice in the city)                              |
| A25    | Gray herons                                              |
| A26    | Great egrets                                             |
| A27    | Cormorants                                               |
| A28    | Albino roe deer                                          |
| A29    | Lions                                                    |
| A30    | Bison                                                    |
| A31    | Reindeer                                                 |
| A32    | Sable antelopes                                          |
| A33    | Wild asses                                               |
| A34    | Pelicans                                                 |
| A35    | Okapis                                                   |
| A36    | Llamas                                                   |
| A37    | Kangaroos                                                |
| A38    | Peacocks                                                 |
| A39    | Lesser kudus                                             |
| A40    | Ponies (twice in the city)                               |
| A41    | Zebus                                                    |
| A42    | Cheetahs                                                 |
| A43    | Ostriches                                                |
| A44    | Mouflons                                                 |
| A45    | Peacock goats                                            |
| A46    | Striped goats                                            |
| A47    | Heath sheep                                              |
| A48    | Storks                                                   |
| A49    | Woolly pigs                                              |
| A50    | Gorillas                                                 |
| A51    | Wild dogs                                                |
| A52    | Pygmy hippos                                             |
| A53    | Snow leopards                                            |
| A54    | King penguins                                            |
| A55    | Jays                                                     |
| A56    | Chimpanzees                                              |
| A57    | Pheasants                                                |
| A58    | Ruffed lemurs                                            |
| A59    | Orang-utans                                              |
| A60    | Macaques                                                 |
| A61    | Bald ibises                                              |
| A62    | Woolly monkeys                                           |
| A63    | Otters                                                   |
| A64    | Minipigs                                                 |
| A65    | Nutrias                                                  |
| A66    | Squirrel monkeys                                         |
| A67    | Ground hornbills                                         |
| A68    | Ring-tailed lemurs                                       |
| A69    | Muntjacs                                                 |
| A70    | Chickens (twice in the city)                             |
| A71    | Keas                                                     |
| A72    | Porcupines                                               |
| A73    | Ursons                                                   |
| A74    | Rabbits                                                  |
| A75    | Meerkats                                                 |
| A76    | Guinea pigs                                              |
| A77    | Frogs                                                    |
| A78    | Lizards                                                  |
| A79    | Eagle owl                                                |
| A80    | Unicorn                                                  |
| A81    | Birds                                                    |
| A82    | Gulls and crows                                          |
| A83    | Basilisk                                                 |
| A84    | Dinosaur                                                 |
| A85    | Whales (passing with the ships)                          |
| A86    | Sea serpent                                              |
| V01    | Motorcycle                                               |
| V02    | Motorcycle, poison green                                 |
| V03    | Quad                                                     |
| V04    | Cargo bike                                               |
| V05    | Cat Car                                                  |
| V06    | Traxxas XRT                                              |
| V07    | Car                                                      |
| V08    | Sports car                                               |
| V09    | SUV                                                      |
| V10    | Van                                                      |
| V11    | Police van                                               |
| V12    | Police van, unmarked                                     |
| V13    | Ambulance                                                |
| V14    | Tipper                                                   |
| V15    | Lorry                                                    |
| V16    | Fire truck                                               |
| V17    | Tank                                                     |
| V18    | Bus (after the Mercedes-Benz eCitaro)                    |
| V19    | Articulated bus (after the Mercedes-Benz Citaro Euro VI) |
| V20    | Double-articulated bus (after the Hess lighTram 25)      |
| V21    | Rega helicopter H145                                     |
| V22    | Rega helicopter AW109                                    |
| V23    | Attack helicopter                                        |
| V24    | Drone                                                    |
| V25    | Fighter jet                                              |
| V26    | UFO                                                      |
| V27    | Airliner                                                 |
| V28    | Police boat                                              |
| V29    | Speedboat                                                |
| V30    | Traxxas DCB M41                                          |
| V31    | Ferry                                                    |
| V32    | Fireboat                                                 |
| V33    | Passenger ship                                           |
| V34    | Container ship                                           |
| V35    | Tanker                                                   |
| V36    | Tram, BVB green (after the Siemens Combino)              |
| V37    | Tram, BLT yellow (after the Stadler Tango)               |
| V38    | S-Bahn train (after the SBB RABe 521)                    |
| V39    | Freight train (engine after the SBB Re 421)              |
