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
| Street map (layers): on the terrain, the roofs as the buildings              | whole area           | `streetmap.js`, `main.js`                 |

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

| Id       | What                                                                                                                                           | Where                              | File                            |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------- |
| P01      | A girl on her pink bike, her sister on a tricycle                                                                                              | Erlenmatt                          | `bike.js`, `catalog.js`         |
| P02, P03 | Cyclists and e-scooter riders                                                                                                                  | Kleinbasel bank, Lange Erlen       | `runners.js`                    |
| P04      | Pedestrians in parties: alone, two, three, with a child (beside or on the shoulders), pram, buggy, dog, wheelchair (alone or pushed), crutches | inner city, Zoo Basel, Lange Erlen | `walkers.js`                    |
| P05      | Joggers, alone or in twos and threes, also with a dog (the Rhine swimmers' without their bags)                                                 | Lange Erlen                        | `swimmers.js`, `lange-erlen.js` |
| P06      | Sex workers in a lane                                                                                                                          | Kleinbasel                         | `catalog.js` (WOMEN)            |
| P07      | Black men, each in other clothes                                                                                                               | Kleinbasel                         | `catalog.js` (MEN)              |
| P08, P09 | Four friends dancing on each Roche tower                                                                                                       | Roche towers                       | `catalog.js`                    |
| P10      | Women sunbathing on towels, a yoga row and dancing friends, some on towels                                                                     | around LV95 2610515, 1268548       | `catalog.js`                    |
| P11      | A Fasnacht clique: drum major, pipers, drummers                                                                                                | Marktplatz                         | `fasnacht.js`, `catalog.js`     |
| P12      | The old man in a cap feeding the swans                                                                                                         | Rhine bank, St. Johann             | `catalog.js`                    |
| P13      | Rhine swimmers and joggers with dry bags                                                                                                       | Rheinweg round                     | `swimmers.js`                   |
| P14      | Football training: teams, goalkeepers, coaches, a throwing drill                                                                               | St. Jakob-Park's pitch             | `football.js`, `catalog.js`     |
| P15      | Dogs of all kinds and sizes: floppy ears, patches, little dresses, sticks, balls; they sit, play, swim to fetch                                | Lange Erlen                        | `people.js`, `lange-erlen.js`   |
| P16      | Dog walkers: one dog up to ten (a dog sitter), owners together, children, prams                                                                | Lange Erlen                        | `walkers.js`, `lange-erlen.js`  |

## Animals

| Id               | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Where                            | File                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | --------------------------------------------------------- |
| A01–A05, A07–A80 | Elephants, rhinos, giraffes, hippos, zebras, seals, flamingos, boars, donkeys, goats, penguins, ducks, lions, bison, reindeer, sable antelopes, wild asses, pelicans, okapis, llamas, kangaroos, peacocks, lesser kudus, ponies, zebus, cheetahs, ostriches, mouflons, peacock goats, heath sheep, storks, gorillas, wild dogs, pygmy hippos, snow leopards, king penguins, chimpanzees, ruffed lemurs, orang-utans, macaques, bald ibises, woolly monkeys, otters, minipigs, nutrias, squirrel monkeys, ground hornbills, ring-tailed lemurs, muntjacs, chickens, keas, porcupines, ursons, meerkats | Zoo Basel                        | `zoo.js`, `zookinds.js`, `catalog.js`                     |
| A01–A05, A07–A80 | A crocodile                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Merian Gärten                    | `zoo.js`, `catalog.js`                                    |
| A01–A05, A07–A80 | Deer, boars, donkeys, chamois, goats, foxes, monkeys, swans, ducks, geese, wildcat, lynx, howling wolf, wolf, wisents, ponies, striped goats, woolly pigs, jays, pheasants, chickens, rabbits, guinea pigs, frogs, lizards, eagle owl                                                                                                                                                                                                                                                                                                                                                                 | Lange Erlen                      | `zoo.js`, `zookinds.js`, `catalog.js`                     |
| A01–A05, A07–A80 | Albino roe deer, roaming freely, fleeing anyone on foot or wheels near                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | woods of the Lange Erlen         | `zoo.js`, `catalog.js`                                    |
| A01–A05, A07–A80 | Gray herons, a great egret, cormorants (one drying its wings)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | not in the city yet              | `zoo.js`, `catalog.js`                                    |
| A06              | Whale families among the ships                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Rhine                            | `ships.js`                                                |
| A81              | Unicorn                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Kannenfeldpark                   | `unicorn.js`, `catalog.js`                                |
| A82              | Gulls sitting, startled by the pulley or oneself                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | ferries' cables, Mittlere Brücke | `perched.js`, `birds.js`, `ferries.js`, `bridgelights.js` |
| A83              | Crows sitting, startled by the pulley or oneself                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | ferries' cables, Mittlere Brücke | `perched.js`, `birds.js`, `ferries.js`, `bridgelights.js` |
| A84              | 4 flocks of gulls                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | by the Rhine                     | `birds.js`, `catalog.js`                                  |
| A85              | 8 flocks of crows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Rhine bridges, Münster, fields   | `birds.js`, `catalog.js`                                  |
| A86              | Pigeons of all colors, a little bigger or smaller each, changing between 15 homes; stepping aside from passers; startled by oneself, on foot or in any vehicle, and by traffic coming, circling above their home and landing again, startled again up there flying to another; chased by passing children and dogs, fed bread by passers                                                                                                                                                                                                                                                              | inner city squares and streets   | `pigeons.js`, `catalog.js`                                |
| A87              | The basilisk, flown as a plane                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Wettsteinbrücke, Grossbasel end  | `basilisk.js`, `catalog.js`                               |
| A88              | Dinosaur                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Merian Gärten                    | `dino.js`, `catalog.js`                                   |
| A89              | The sea serpent                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Rhine before the Roche towers    | `serpent.js`, `catalog.js`                                |
| P12              | A swan family, fed by the old man                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Rhine bank, St. Johann           | `zoo.js` (createSwans)                                    |
| P13              | Swan families beside the Rhine swimmers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Rheinweg round                   | `swimmers.js`                                             |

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
| P05    | Joggers                                                  |
| P06    | Women in Kleinbasel (all 16)                             |
| P07    | Men in Kleinbasel (all 30)                               |
| P08    | Friends dancing on Roche Bau 1 (other looks)             |
| P09    | Friends dancing on Roche Bau 2                           |
| P10    | Sunbathing, yoga and dancing                             |
| P11    | Fasnacht clique                                          |
| P12    | Old man feeding swans                                    |
| P13    | Rhine swimmers (with swans)                              |
| P14    | Football training                                        |
| P15    | Dogs                                                     |
| P16    | Dog walkers                                              |
| A01    | Elephants                                                |
| A02    | Rhinos                                                   |
| A03    | Giraffes                                                 |
| A04    | Hippos                                                   |
| A05    | Zebras                                                   |
| A06    | Whales (passing with the ships)                          |
| A07    | Seals                                                    |
| A08    | Deer (twice in the city)                                 |
| A09    | Flamingos                                                |
| A10    | Boars (twice in the city)                                |
| A11    | Donkeys (twice in the city)                              |
| A12    | Chamois                                                  |
| A13    | Goats (three times in the city)                          |
| A14    | Foxes                                                    |
| A15    | Crocodile                                                |
| A16    | Monkeys                                                  |
| A17    | Penguins                                                 |
| A18    | Swans (twice in the city)                                |
| A19    | Ducks (three times in the city)                          |
| A20    | Geese                                                    |
| A21    | Wildcat                                                  |
| A22    | Lynx                                                     |
| A23    | Howling wolf (twice in the city)                         |
| A24    | Wolf (four times in the city)                            |
| A25    | Wisents (twice in the city)                              |
| A26    | Gray herons                                              |
| A27    | Great egrets                                             |
| A28    | Cormorants                                               |
| A29    | Albino roe deer                                          |
| A30    | Lions                                                    |
| A31    | Bison                                                    |
| A32    | Reindeer                                                 |
| A33    | Sable antelopes                                          |
| A34    | Wild asses                                               |
| A35    | Pelicans                                                 |
| A36    | Okapis                                                   |
| A37    | Llamas                                                   |
| A38    | Kangaroos                                                |
| A39    | Peacocks                                                 |
| A40    | Lesser kudus                                             |
| A41    | Ponies (twice in the city)                               |
| A42    | Zebus                                                    |
| A43    | Cheetahs                                                 |
| A44    | Ostriches                                                |
| A45    | Mouflons                                                 |
| A46    | Peacock goats                                            |
| A47    | Striped goats                                            |
| A48    | Heath sheep                                              |
| A49    | Storks                                                   |
| A50    | Woolly pigs                                              |
| A51    | Gorillas                                                 |
| A52    | Wild dogs                                                |
| A53    | Pygmy hippos                                             |
| A54    | Snow leopards                                            |
| A55    | King penguins                                            |
| A56    | Jays                                                     |
| A57    | Chimpanzees                                              |
| A58    | Pheasants                                                |
| A59    | Ruffed lemurs                                            |
| A60    | Orang-utans                                              |
| A61    | Macaques                                                 |
| A62    | Bald ibises                                              |
| A63    | Woolly monkeys                                           |
| A64    | Otters                                                   |
| A65    | Minipigs                                                 |
| A66    | Nutrias                                                  |
| A67    | Squirrel monkeys                                         |
| A68    | Ground hornbills                                         |
| A69    | Ring-tailed lemurs                                       |
| A70    | Muntjacs                                                 |
| A71    | Chickens (twice in the city)                             |
| A72    | Keas                                                     |
| A73    | Porcupines                                               |
| A74    | Ursons                                                   |
| A75    | Rabbits                                                  |
| A76    | Meerkats                                                 |
| A77    | Guinea pigs                                              |
| A78    | Frogs                                                    |
| A79    | Lizards                                                  |
| A80    | Eagle owl                                                |
| A81    | Unicorn                                                  |
| A82    | Gulls, sitting                                           |
| A83    | Crows, sitting                                           |
| A84    | Gull flocks (four in the city)                           |
| A85    | Crow flocks (eight in the city)                          |
| A86    | Pigeons                                                  |
| A87    | Basilisk                                                 |
| A88    | Dinosaur                                                 |
| A89    | Sea serpent                                              |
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
