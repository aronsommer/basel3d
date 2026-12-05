// The Lange Erlen's ways (WGS84 points), on OSM's paths within a meter, each from a junction to
// the next, which shares its point; no tree stands on them. On them people walking their dogs, in
// parties as in the inner city (src/walkers.js), with one dog up to many, dogs of all kinds (some
// in a little dress), joggers (the Rhine swimmers', src/swimmers.js) and a few cyclists (the
// Rhine's, src/runners.js). Their dogs play: fetch a ball or stick thrown for them (swimming for it
// in the water now and then) and keep it till thrown again, run off between the ways and back
// (never into the water), greet the dogs of parties theirs meets or passes, now and then running
// off together, sit while their party stands.
import * as THREE from "three";
import { fromWGS84 } from "./geo.js";
import { createRunners } from "./runners.js";
import { JOGGING } from "./swimmers.js";
import { PARTIES, STRIDE, createParties, createWalkers } from "./walkers.js";

const LANGE_ERLEN = [
  [
    [47.575171, 7.603039],
    [47.575177, 7.602866],
    [47.575132, 7.602262],
    [47.575103, 7.601983],
    [47.575061, 7.601809],
    [47.575043, 7.601617],
    [47.575058, 7.601512],
    [47.574525, 7.601857],
    [47.574535, 7.601919],
  ],
  [
    [47.575171, 7.603039],
    [47.575599, 7.60751],
  ],
  [
    [47.575171, 7.603039],
    [47.575094, 7.603054],
    [47.575098, 7.603159],
    [47.575412, 7.60618],
    [47.575452, 7.606828],
    [47.575508, 7.607175],
    [47.575527, 7.60753],
  ],
  [
    [47.575599, 7.60751],
    [47.575788, 7.609389],
  ],
  [
    [47.575599, 7.60751],
    [47.575527, 7.60753],
  ],
  [
    [47.575788, 7.609389],
    [47.575832, 7.609602],
  ],
  [
    [47.575788, 7.609389],
    [47.575662, 7.608981],
  ],
  [
    [47.575832, 7.609602],
    [47.575846, 7.610056],
  ],
  [
    [47.575832, 7.609602],
    [47.575286, 7.609717],
  ],
  [
    [47.575846, 7.610056],
    [47.575927, 7.610942],
    [47.576077, 7.612104],
    [47.576097, 7.612728],
  ],
  [
    [47.575846, 7.610056],
    [47.57576, 7.61007],
  ],
  [
    [47.576097, 7.612728],
    [47.576289, 7.614761],
    [47.576639, 7.618109],
  ],
  [
    [47.576097, 7.612728],
    [47.57598, 7.612753],
  ],
  [
    [47.576639, 7.618109],
    [47.576681, 7.618457],
  ],
  [
    [47.576639, 7.618109],
    [47.576542, 7.617881],
    [47.576472, 7.617889],
  ],
  [
    [47.576681, 7.618457],
    [47.57671, 7.618614],
  ],
  [
    [47.576681, 7.618457],
    [47.576587, 7.618488],
    [47.576569, 7.618317],
    [47.576517, 7.61818],
    [47.576472, 7.617889],
  ],
  [
    [47.57671, 7.618614],
    [47.576751, 7.618877],
  ],
  [
    [47.57671, 7.618614],
    [47.576184, 7.618795],
  ],
  [
    [47.576751, 7.618877],
    [47.576767, 7.618985],
  ],
  [
    [47.576751, 7.618877],
    [47.576647, 7.619103],
    [47.576686, 7.61932],
  ],
  [
    [47.576767, 7.618985],
    [47.576777, 7.619037],
  ],
  [
    [47.576767, 7.618985],
    [47.576739, 7.619259],
    [47.576686, 7.61932],
  ],
  [
    [47.576777, 7.619037],
    [47.576933, 7.61983],
    [47.577351, 7.621203],
    [47.577515, 7.621594],
  ],
  [
    [47.576777, 7.619037],
    [47.576942, 7.61931],
    [47.577787, 7.621135],
  ],
  [
    [47.577515, 7.621594],
    [47.577654, 7.621928],
    [47.577928, 7.622498],
    [47.578331, 7.623196],
    [47.578836, 7.623973],
  ],
  [
    [47.577515, 7.621594],
    [47.577787, 7.621135],
  ],
  [
    [47.578836, 7.623973],
    [47.578975, 7.62417],
  ],
  [
    [47.578836, 7.623973],
    [47.578624, 7.623824],
    [47.578586, 7.623869],
    [47.578454, 7.623697],
    [47.578019, 7.622976],
    [47.577711, 7.622398],
    [47.577429, 7.621777],
    [47.577184, 7.621143],
    [47.576979, 7.620512],
    [47.576804, 7.619869],
    [47.576686, 7.61932],
  ],
  [
    [47.578836, 7.623973],
    [47.578861, 7.624342],
    [47.581748, 7.62905],
  ],
  [
    [47.578975, 7.62417],
    [47.58092, 7.627365],
    [47.581441, 7.628305],
  ],
  [
    [47.578975, 7.62417],
    [47.579126, 7.623968],
    [47.579133, 7.623933],
  ],
  [
    [47.581441, 7.628305],
    [47.581604, 7.628567],
  ],
  [
    [47.581441, 7.628305],
    [47.581048, 7.628821],
  ],
  [
    [47.581441, 7.628305],
    [47.58143, 7.628213],
    [47.581487, 7.62781],
    [47.581514, 7.627782],
    [47.581512, 7.62766],
    [47.581531, 7.627617],
    [47.581478, 7.627364],
    [47.58147, 7.627264],
    [47.581488, 7.627154],
    [47.581551, 7.626993],
    [47.581862, 7.626396],
    [47.581891, 7.626289],
  ],
  [
    [47.581604, 7.628567],
    [47.58554, 7.635014],
  ],
  [
    [47.581604, 7.628567],
    [47.581748, 7.62905],
  ],
  [
    [47.58554, 7.635014],
    [47.586495, 7.636543],
  ],
  [
    [47.58554, 7.635014],
    [47.58546, 7.635127],
  ],
  [
    [47.586495, 7.636543],
    [47.586115, 7.637043],
  ],
  [
    [47.586495, 7.636543],
    [47.586894, 7.63722],
    [47.586724, 7.637076],
    [47.586682, 7.637118],
    [47.58546, 7.635127],
  ],
  [
    [47.586115, 7.637043],
    [47.586043, 7.636926],
  ],
  [
    [47.586115, 7.637043],
    [47.586591, 7.63782],
    [47.586658, 7.63774],
    [47.585881, 7.636436],
  ],
  [
    [47.586043, 7.636926],
    [47.585083, 7.635372],
    [47.583493, 7.632872],
    [47.581066, 7.62885],
  ],
  [
    [47.586043, 7.636926],
    [47.585881, 7.636436],
  ],
  [
    [47.581066, 7.62885],
    [47.581048, 7.628821],
  ],
  [
    [47.581066, 7.62885],
    [47.581368, 7.62905],
  ],
  [
    [47.581048, 7.628821],
    [47.581022, 7.628779],
  ],
  [
    [47.581022, 7.628779],
    [47.579952, 7.627041],
    [47.578679, 7.624914],
    [47.578383, 7.624535],
  ],
  [
    [47.581022, 7.628779],
    [47.580999, 7.628602],
    [47.580901, 7.628285],
  ],
  [
    [47.578383, 7.624535],
    [47.578262, 7.624348],
  ],
  [
    [47.578383, 7.624535],
    [47.578536, 7.62447],
    [47.578551, 7.624431],
    [47.580901, 7.628285],
  ],
  [
    [47.578262, 7.624348],
    [47.577886, 7.623735],
    [47.577164, 7.62238],
  ],
  [
    [47.578262, 7.624348],
    [47.578353, 7.624257],
    [47.57847, 7.624249],
    [47.577841, 7.623248],
    [47.577446, 7.622511],
    [47.577374, 7.62255],
    [47.577164, 7.62238],
  ],
  [
    [47.577164, 7.62238],
    [47.57708, 7.622185],
  ],
  [
    [47.57708, 7.622185],
    [47.576969, 7.621782],
    [47.576838, 7.621415],
    [47.57662, 7.620718],
    [47.57637, 7.6198],
    [47.576196, 7.618873],
  ],
  [
    [47.57708, 7.622185],
    [47.577119, 7.622097],
    [47.577157, 7.621942],
    [47.577149, 7.621844],
    [47.576942, 7.621292],
    [47.576797, 7.62085],
    [47.576666, 7.620404],
    [47.576532, 7.619875],
    [47.576305, 7.619132],
    [47.576196, 7.618873],
  ],
  [
    [47.576196, 7.618873],
    [47.576184, 7.618795],
  ],
  [
    [47.576184, 7.618795],
    [47.576178, 7.618743],
  ],
  [
    [47.576178, 7.618743],
    [47.576127, 7.618254],
  ],
  [
    [47.576178, 7.618743],
    [47.576299, 7.618698],
    [47.576198, 7.617776],
  ],
  [
    [47.576127, 7.618254],
    [47.575881, 7.615754],
  ],
  [
    [47.576127, 7.618254],
    [47.576198, 7.617776],
  ],
  [
    [47.575881, 7.615754],
    [47.575736, 7.614271],
  ],
  [
    [47.575881, 7.615754],
    [47.576005, 7.615726],
  ],
  [
    [47.575736, 7.614271],
    [47.575603, 7.612923],
  ],
  [
    [47.575736, 7.614271],
    [47.575865, 7.614245],
  ],
  [
    [47.575603, 7.612923],
    [47.575555, 7.61243],
    [47.575457, 7.61173],
    [47.575436, 7.611296],
    [47.575286, 7.609717],
  ],
  [
    [47.575603, 7.612923],
    [47.575737, 7.612892],
  ],
  [
    [47.575286, 7.609717],
    [47.57527, 7.60954],
  ],
  [
    [47.57527, 7.60954],
    [47.575203, 7.608879],
  ],
  [
    [47.57527, 7.60954],
    [47.575362, 7.609515],
  ],
  [
    [47.575203, 7.608879],
    [47.574964, 7.60641],
  ],
  [
    [47.575203, 7.608879],
    [47.575249, 7.608513],
  ],
  [
    [47.574964, 7.60641],
    [47.574741, 7.604092],
  ],
  [
    [47.574964, 7.60641],
    [47.575042, 7.606393],
  ],
  [
    [47.574741, 7.604092],
    [47.574663, 7.603318],
  ],
  [
    [47.574741, 7.604092],
    [47.574824, 7.604089],
  ],
  [
    [47.574663, 7.603318],
    [47.574692, 7.603172],
    [47.574652, 7.602714],
    [47.574604, 7.602214],
    [47.574535, 7.601919],
  ],
  [
    [47.574663, 7.603318],
    [47.574771, 7.603294],
  ],
  [
    [47.574535, 7.601919],
    [47.574632, 7.602116],
    [47.574667, 7.602118],
    [47.574771, 7.603294],
  ],
  [
    [47.575527, 7.60753],
    [47.575597, 7.608073],
    [47.575662, 7.608981],
  ],
  [
    [47.575662, 7.608981],
    [47.57576, 7.61007],
  ],
  [
    [47.57576, 7.61007],
    [47.575755, 7.610411],
    [47.57598, 7.612753],
  ],
  [
    [47.57598, 7.612753],
    [47.576472, 7.617889],
  ],
  [
    [47.581748, 7.62905],
    [47.58546, 7.635127],
  ],
  [
    [47.585881, 7.636436],
    [47.581368, 7.62905],
  ],
  [
    [47.581368, 7.62905],
    [47.580901, 7.628285],
  ],
  [
    [47.576198, 7.617776],
    [47.576005, 7.615726],
  ],
  [
    [47.576005, 7.615726],
    [47.575865, 7.614245],
  ],
  [
    [47.575865, 7.614245],
    [47.575737, 7.612892],
  ],
  [
    [47.575737, 7.612892],
    [47.575506, 7.610444],
    [47.575469, 7.610454],
    [47.575419, 7.610309],
    [47.575362, 7.609515],
  ],
  [
    [47.575362, 7.609515],
    [47.575281, 7.608617],
    [47.575249, 7.608513],
  ],
  [
    [47.575249, 7.608513],
    [47.575042, 7.606393],
  ],
  [
    [47.575042, 7.606393],
    [47.574824, 7.604089],
  ],
  [
    [47.574824, 7.604089],
    [47.574771, 7.603294],
  ],
  [
    [47.577787, 7.621135],
    [47.578478, 7.622693],
    [47.578822, 7.623375],
    [47.579133, 7.623933],
  ],
  [
    [47.577787, 7.621135],
    [47.57788, 7.621113],
    [47.577953, 7.620882],
    [47.578, 7.620812],
    [47.578057, 7.620778],
    [47.578936, 7.620645],
    [47.579149, 7.62056],
    [47.579428, 7.620416],
    [47.579617, 7.620268],
  ],
  [
    [47.579133, 7.623933],
    [47.579242, 7.623813],
    [47.57955, 7.623646],
    [47.579709, 7.623525],
    [47.57981, 7.623401],
    [47.579903, 7.623325],
    [47.580004, 7.623316],
    [47.580053, 7.623357],
    [47.580177, 7.623215],
    [47.580266, 7.623168],
  ],
  [
    [47.580266, 7.623168],
    [47.580257, 7.623002],
  ],
  [
    [47.580266, 7.623168],
    [47.580279, 7.62334],
    [47.580324, 7.623407],
    [47.58042, 7.623452],
    [47.581006, 7.623856],
    [47.58111, 7.623948],
    [47.581233, 7.624072],
    [47.581378, 7.624277],
    [47.581463, 7.62443],
    [47.581676, 7.625019],
    [47.581747, 7.625307],
    [47.581828, 7.625733],
    [47.581891, 7.626289],
  ],
  [
    [47.581891, 7.626289],
    [47.582035, 7.62627],
    [47.582237, 7.626189],
    [47.582412, 7.626089],
    [47.582586, 7.625919],
    [47.582713, 7.625713],
    [47.583027, 7.625072],
    [47.583349, 7.624577],
    [47.583671, 7.624178],
    [47.583774, 7.624118],
  ],
  [
    [47.583774, 7.624118],
    [47.583914, 7.624024],
    [47.584038, 7.62388],
    [47.584322, 7.623419],
    [47.584364, 7.623063],
    [47.584382, 7.622684],
    [47.584663, 7.621478],
    [47.584002, 7.620929],
    [47.583759, 7.620606],
  ],
  [
    [47.583774, 7.624118],
    [47.583553, 7.623929],
    [47.582976, 7.623601],
    [47.582922, 7.623593],
  ],
  [
    [47.583759, 7.620606],
    [47.58362, 7.621107],
    [47.583463, 7.621758],
    [47.583347, 7.622324],
    [47.583207, 7.622646],
  ],
  [
    [47.583759, 7.620606],
    [47.582794, 7.619338],
  ],
  [
    [47.583759, 7.620606],
    [47.583722, 7.620401],
    [47.583666, 7.619866],
    [47.583687, 7.619583],
    [47.583749, 7.619156],
    [47.583794, 7.618696],
  ],
  [
    [47.583207, 7.622646],
    [47.582922, 7.623593],
  ],
  [
    [47.583207, 7.622646],
    [47.583038, 7.622498],
    [47.582668, 7.622262],
    [47.582372, 7.621931],
    [47.582028, 7.62166],
  ],
  [
    [47.582922, 7.623593],
    [47.582672, 7.623537],
    [47.582257, 7.623164],
    [47.582159, 7.623007],
    [47.58203, 7.62271],
  ],
  [
    [47.58203, 7.62271],
    [47.582101, 7.622191],
    [47.582059, 7.621788],
    [47.582028, 7.62166],
  ],
  [
    [47.58203, 7.62271],
    [47.581924, 7.622446],
    [47.581894, 7.622109],
    [47.581867, 7.622049],
    [47.581344, 7.621718],
    [47.58109, 7.621506],
    [47.580959, 7.62137],
  ],
  [
    [47.582028, 7.62166],
    [47.582054, 7.621432],
    [47.58223, 7.620712],
    [47.582414, 7.620143],
    [47.582543, 7.619766],
    [47.582643, 7.619553],
    [47.582718, 7.619425],
    [47.582794, 7.619338],
  ],
  [
    [47.582028, 7.62166],
    [47.581931, 7.621648],
    [47.581787, 7.62155],
    [47.581595, 7.621317],
    [47.581276, 7.62077],
    [47.581221, 7.620573],
  ],
  [
    [47.582794, 7.619338],
    [47.58228, 7.618826],
    [47.581867, 7.618107],
  ],
  [
    [47.582794, 7.619338],
    [47.583149, 7.618888],
    [47.583293, 7.618512],
    [47.583359, 7.618383],
    [47.583406, 7.618381],
    [47.583752, 7.618707],
    [47.583794, 7.618696],
  ],
  [
    [47.581221, 7.620573],
    [47.580966, 7.621262],
    [47.580959, 7.62137],
  ],
  [
    [47.581221, 7.620573],
    [47.581453, 7.619994],
    [47.581537, 7.619697],
    [47.581706, 7.618518],
    [47.581867, 7.618107],
  ],
  [
    [47.580257, 7.623002],
    [47.580388, 7.622905],
    [47.580438, 7.622846],
    [47.580524, 7.622668],
    [47.580947, 7.621502],
    [47.580959, 7.62137],
  ],
  [
    [47.580257, 7.623002],
    [47.580155, 7.622053],
    [47.580104, 7.621801],
    [47.57994, 7.621317],
    [47.579825, 7.620779],
    [47.579617, 7.620268],
  ],
  [
    [47.579617, 7.620268],
    [47.579815, 7.620087],
    [47.580001, 7.619852],
    [47.580321, 7.619318],
    [47.580555, 7.618692],
    [47.580924, 7.616849],
    [47.581005, 7.61659],
    [47.581105, 7.616428],
  ],
  [
    [47.579617, 7.620268],
    [47.579312, 7.619657],
    [47.579005, 7.619134],
    [47.578985, 7.619048],
    [47.57924, 7.61816],
    [47.579283, 7.617983],
    [47.579307, 7.617806],
    [47.579285, 7.617581],
    [47.579164, 7.616872],
    [47.579153, 7.616542],
    [47.579216, 7.61609],
    [47.579347, 7.615632],
    [47.579393, 7.61527],
    [47.579422, 7.615149],
    [47.579489, 7.615001],
    [47.579581, 7.614914],
    [47.5797, 7.614904],
    [47.579814, 7.614957],
    [47.57996, 7.615085],
    [47.580616, 7.615788],
  ],
  [
    [47.581105, 7.616428],
    [47.581223, 7.61666],
    [47.581508, 7.617369],
    [47.581867, 7.618107],
  ],
  [
    [47.581105, 7.616428],
    [47.581282, 7.616187],
    [47.581391, 7.616094],
    [47.581595, 7.61599],
    [47.581703, 7.615962],
    [47.581999, 7.616009],
    [47.582567, 7.616324],
    [47.582841, 7.616452],
    [47.583129, 7.616494],
    [47.583357, 7.616459],
    [47.583577, 7.616364],
  ],
  [
    [47.581105, 7.616428],
    [47.580906, 7.616094],
    [47.580616, 7.615788],
  ],
  [
    [47.583577, 7.616364],
    [47.583604, 7.616347],
  ],
  [
    [47.583577, 7.616364],
    [47.583645, 7.615437],
  ],
  [
    [47.583604, 7.616347],
    [47.584275, 7.616671],
  ],
  [
    [47.583604, 7.616347],
    [47.583951, 7.616055],
    [47.584116, 7.615951],
  ],
  [
    [47.584275, 7.616671],
    [47.584079, 7.617501],
    [47.583901, 7.618],
    [47.583883, 7.618515],
    [47.583864, 7.618622],
    [47.583832, 7.618687],
    [47.583794, 7.618696],
  ],
  [
    [47.584275, 7.616671],
    [47.584438, 7.616689],
    [47.584546, 7.616738],
    [47.584431, 7.616201],
    [47.584376, 7.615838],
    [47.584116, 7.615951],
  ],
  [
    [47.584116, 7.615951],
    [47.5841, 7.615837],
    [47.584117, 7.615675],
    [47.584008, 7.615585],
    [47.583732, 7.615493],
    [47.583645, 7.615437],
  ],
  [
    [47.580616, 7.615788],
    [47.58082, 7.615461],
    [47.581594, 7.614346],
    [47.581846, 7.613927],
    [47.582788, 7.615009],
    [47.583454, 7.615215],
    [47.58353, 7.61533],
    [47.583645, 7.615437],
  ],
];

// The ways in scene [x, z] points.
export const langeErlenWays = LANGE_ERLEN.map((way) =>
  way.map(([lat, lon]) => fromWGS84(lat, lon)),
);

const CLEAR = 1.5; // meters from a way's middle
const CELL = 25; // meters
const at = (v) => Math.floor(v / CELL);
// Per CELL square (i * 4096 + j at at(x), at(z)) the segments [ax, az, bx, bz] within CLEAR of it.
const cells = new Map();
for (const way of langeErlenWays)
  for (let k = 1; k < way.length; k++) {
    const [ax, az, bx, bz] = [...way[k - 1], ...way[k]];
    for (let i = at(Math.min(ax, bx) - CLEAR); i <= at(Math.max(ax, bx) + CLEAR); i++)
      for (let j = at(Math.min(az, bz) - CLEAR); j <= at(Math.max(az, bz) + CLEAR); j++) {
        if (!cells.has(i * 4096 + j)) cells.set(i * 4096 + j, []);
        cells.get(i * 4096 + j).push([ax, az, bx, bz]);
      }
  }
const ends = langeErlenWays.flat();
const [west, east] = [Math.min, Math.max].map((f) => f(...ends.map(([x]) => x)));
const [north, south] = [Math.min, Math.max].map((f) => f(...ends.map(([, z]) => z)));
// Whether a tree at x, z would stand on the ways: within CLEAR of one.
export function onLangeErlen(x, z) {
  if (x < west - CLEAR || x > east + CLEAR || z < north - CLEAR || z > south + CLEAR) return false;
  for (const [ax, az, bx, bz] of cells.get(at(x) * 4096 + at(z)) ?? []) {
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    if ((x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2 < CLEAR ** 2) return true;
  }
  return false;
}

// The ways as one loop round them all, each way there and back: from a junction along each way not
// yet taken, on from its end unless reached before, then back. Where it turns back it turns TURN
// meters before the end, so those on it cross to their other side there.
const TURN = 1;
const key = ([x, z]) => `${x} ${z}`;
// Junction → [way, whether the way starts there] of each way at it.
function junctions(ways) {
  const ends = new Map();
  ways.forEach((way, i) => {
    for (const [end, starts] of [
      [way[0], true],
      [way.at(-1), false],
    ])
      (ends.get(key(end)) ?? ends.set(key(end), []).get(key(end))).push([i, starts]);
  });
  return ends;
}
const along = (way, starts) => (starts ? way : way.toReversed());
function tourOf(ways) {
  const ends = junctions(ways);
  const [taken, reached, walk] = [new Set(), new Set(), [ways[0][0]]];
  const visit = (point) => {
    reached.add(key(point));
    for (const [i, starts] of ends.get(key(point))) {
      if (taken.has(i)) continue;
      taken.add(i);
      const way = along(ways[i], starts);
      walk.push(...way.slice(1));
      if (!reached.has(key(way.at(-1)))) visit(way.at(-1));
      walk.push(...way.toReversed().slice(1));
    }
  };
  visit(ways[0][0]);
  walk.pop(); // the first again
  const n = walk.length;
  return walk.flatMap((p, i) => {
    const [before, after] = [walk[(i + n - 1) % n], walk[(i + 1) % n]];
    if (key(before) !== key(after)) return [p];
    const length = Math.hypot(before[0] - p[0], before[1] - p[1]);
    const t = Math.min(TURN, length / 2) / length;
    const near = [p[0] + (before[0] - p[0]) * t, p[1] + (before[1] - p[1]) * t];
    return [near, p, near];
  });
}
// The longest of the shortest ways between two junctions: [x, z] points.
function trailOf(ways) {
  const ends = junctions(ways);
  const lengths = ways.map((way) =>
    way.slice(1).reduce((sum, [x, z], k) => sum + Math.hypot(x - way[k][0], z - way[k][1]), 0),
  );
  let best = { length: -1 };
  for (const start of ends.keys()) {
    const [far, via, open] = [new Map([[start, 0]]), new Map(), new Set([start])];
    while (open.size) {
      let u = null;
      for (const k of open) if (u === null || far.get(k) < far.get(u)) u = k;
      open.delete(u);
      for (const [i, starts] of ends.get(u)) {
        const v = key(along(ways[i], starts).at(-1));
        const d = far.get(u) + lengths[i];
        if (d >= (far.get(v) ?? Infinity)) continue;
        far.set(v, d);
        via.set(v, [u, i, starts]);
        open.add(v);
      }
    }
    for (const [end, length] of far) if (length > best.length) best = { length, start, end, via };
  }
  const points = [];
  for (let v = best.end; v !== best.start;) {
    const [u, i, starts] = best.via.get(v);
    points.unshift(...along(ways[i], starts).slice(1));
    v = u;
  }
  return [best.start.split(" ").map(Number), ...points];
}

// The dogs, each its fur (skin), ears, eyes and nose (hair), size and shape (times as wide, high
// and long), ears floppy (head long), a patch on its back or a little dress (bottom, its frill
// hat); a collar of COLLARS in turn; all wag their tails and have eyes; a stick they carry is
// STICK, a ball BALL (carrying).
const COLLARS = [0xc0392b, 0x1e88e5, 0x2e7d32, 0xffd600, 0xff00a8, 0xff6f00, 0x111111];
const [STICK, BALL] = [0x7a5230, 0xd4e157];
const DOGS = [
  { skin: 0x8b4513, hair: 0x3a1a0a, size: 0.7, shape: [1, 0.6, 1.5], head: "long" }, // dachshund
  { skin: 0xd8b98a, hair: 0x3a2414, size: 0.45, shape: [1, 1, 0.85], coat: [0xff69b4, 0xffffff] },
  { skin: 0xe8c77a, hair: 0x8a6a3a, size: 1.15, head: "long" }, // labrador
  { skin: 0xf4f4f4, hair: 0x222222, size: 1.1, shape: [0.9, 1.1, 1.05], patch: 0x111111 },
  { skin: 0xa8a8a8, hair: 0x505050, size: 1.15, shape: [0.75, 1.25, 1.2] }, // greyhound
  { skin: 0x4a4a4a, hair: 0x7a6a5a, size: 1.7, shape: [0.9, 1.15, 1.05] }, // great dane
  { skin: 0xc8a165, hair: 0x3a2a1a, size: 0.8, shape: [1.5, 0.75, 0.9], patch: 0xffffff },
  { skin: 0xd9822b, hair: 0x5a3010, size: 0.75, shape: [1.1, 0.6, 1.25], patch: 0xffffff }, // corgi
  { skin: 0xf0f0f0, hair: 0x333333, size: 1.1, patch: 0x7a7a7a }, // husky
  { skin: 0xffffff, hair: 0x9a9a9a, size: 0.8, head: "long", coat: [0x1e88e5, 0xffd600] }, // poodle
  {
    skin: 0xd8b98a,
    hair: 0x222222,
    size: 0.55,
    shape: [1.3, 0.9, 0.85],
    coat: [0x8e24aa, 0xff69b4],
  },
  { skin: 0x222222, hair: 0x8b5a2b, size: 1.35, head: "long", patch: 0x8b4513 }, // bernese
  { skin: 0x8b5a2b, hair: 0x222222, size: 1.2, patch: 0x1a1a1a }, // shepherd
  { skin: 0xf4f4f4, hair: 0x6b4a2a, size: 0.8, head: "long", patch: 0x8b4513 }, // beagle
  { skin: 0xf4f4f4, hair: 0x8b4513, size: 1.6, head: "long", patch: 0xa0522d }, // st. bernard
  { skin: 0x222222, hair: 0x6b4a2a, size: 1.15, head: "long" }, // black labrador
  { skin: 0xf0e0c0, hair: 0x9a7a5a, size: 0.5, shape: [1.2, 0.9, 0.9], coat: [0xff1744, 0xffffff] },
].map(({ patch, coat, ...dog }, k) => ({
  ...dog,
  top: COLLARS[k % COLLARS.length],
  shoes: STICK,
  ...(coat && { bottom: coat[0], hat: coat[1] }),
  ...(patch && { bottom: patch }),
  extras: ["wag", "eyes", ...(coat ? ["coat"] : patch ? ["patch"] : [])],
}));
// Carrying a stick or a ball in its mouth (thing), or nothing (null); what one carries.
const carrying = (look, thing) => ({
  ...look,
  shoes: thing === "ball" ? BALL : STICK,
  extras: [...look.extras.filter((e) => e !== "stick" && e !== "ball"), ...(thing ? [thing] : [])],
});
const carried = (m) => m.look.extras.find((e) => e === "stick" || e === "ball");

// Who walks together (as PARTIES in src/walkers.js): those of the inner city, and parties with
// dogs beside, ahead or behind them (dog: one at right, ahead meters, roaming so far ahead and back
// and aside), one with a big stick far enough ahead its stick passes its people, a dog sitter's
// pack; joggers (jog) alone, in twos or threes, one with its dog. SHARES of each, the rest alone.
const dog = (right, ahead, play = [0.8, 0.25]) => ({
  look: "dog",
  at: [right, ahead],
  stride: 1.6,
  play,
  poses: ["walk", "squat"],
});
const pack = (right, ahead) => dog(right, ahead, [0.35, 0.15]); // one of many, keeping close
const jog = (right = 0, ahead = 0) => ({
  look: "jogger",
  at: [right, ahead],
  stride: JOGGING.stride / STRIDE,
  lean: JOGGING.lean,
  poses: ["run", "stand"],
  pace: JOGGING.pace / 1.35, // of a walker's pace
  quiet: true,
});
const PARTY = {
  ...PARTIES,
  shoulders: [...PARTIES.shoulders, dog(0.3, 1.7)],
  pram: [...PARTIES.pram, { look: 2, at: [0.9, 0.2] }, dog(0.8, -1.4)],
  dog: [{}, dog(0.75, 0.5)],
  ahead: [{}, dog(0.25, 1.8)],
  behind: [{}, dog(0.4, -1.6)],
  dogs: [{}, dog(0.3, 1.7), dog(0.9, -1.3)],
  stick: [{}, { ...dog(0.7, 1.9, [0.5, 0.15]), wear: { extras: ["wag", "eyes", "stick"] } }],
  kids: [{}, PARTIES.child[1], dog(0.2, 1.8), dog(1, -1.3)],
  owners: [{}, { look: 1, at: [0.9, 0.2] }, dog(0.2, 1.8), dog(1.2, 1.7), dog(0.5, -1.4)],
  friends: [
    {},
    { look: 1, at: [0.9, 0.3] },
    { look: 2, at: [0.45, -1] },
    dog(0.2, 1.9),
    dog(1.2, 1.8),
    dog(0.2, -2.2),
    dog(1.1, -2.1),
  ],
  sitter: [
    {},
    pack(0.25, 1.5),
    pack(1.05, 1.3),
    pack(1.6, 0.45),
    pack(0.6, 2.4),
    pack(1.45, 2.3),
    pack(1.6, -0.6),
    pack(0.85, -1.1),
    pack(0.1, -1.6),
    pack(1.2, -2),
    pack(0.7, 3.3),
  ],
  jogger: [jog()],
  joggers: [jog(), jog(0.9, 0.1)],
  trio: [jog(), jog(0.9, 0), jog(0.45, -1.2)],
  running: [jog(), dog(0.3, 1.6, [0.4, 0.15])],
};
const SHARES = {
  two: 0.06,
  three: 0.03,
  child: 0.03,
  shoulders: 0.03,
  pram: 0.04,
  buggy: 0.02,
  chair: 0.01,
  pushed: 0.01,
  crutches: 0.01,
  dog: 0.06,
  ahead: 0.04,
  behind: 0.04,
  dogs: 0.1,
  stick: 0.07,
  kids: 0.05,
  owners: 0.07,
  friends: 0.04,
  sitter: 0.04,
  jogger: 0.09,
  joggers: 0.05,
  trio: 0.02,
  running: 0.04,
};
// The parties in the showroom: those with dogs; joggers alone (and in pairs), running; each dog
// alone, standing, some sitting, carrying a stick or a ball.
const WITH_DOGS = [
  "dog",
  "dogs",
  "stick",
  "shoulders",
  "pram",
  "kids",
  "owners",
  "friends",
  "sitter",
];
const SHOW = {
  walkers: Object.fromEntries(WITH_DOGS.map((kind) => [kind, PARTY[kind]])),
  joggers: [[jog()], [jog()], [jog(), jog(0.9, 0.1)], [jog()]].map((party) =>
    party.map((one) => ({ ...one, poses: ["run", "run"] })),
  ),
  dogs: DOGS.map((look, k) => [
    {
      look: "dog",
      poses: ["walk", k % 4 === 1 ? "squat" : "stand"],
      ...(k % 4 === 3 && { wear: carrying(look, k % 8 === 3 ? "stick" : "ball") }),
    },
  ]),
};

const [COUNT, RADIUS, SPARE] = [35, 250, 8]; // parties within RADIUS meters of the view's center
const PASS = 0.7; // of its pace, below which one going its way is passed
const RIDERS = 2; // cyclists (no scooters)
// Per second, the chance of a party with dogs: its first throwing a ball or stick for one, one
// running off; of parties meeting, their dogs greeting or running off together (else they sit,
// listening).
const [FETCH, OFF] = [1 / 60, 1 / 90];
const [GREET, TOGETHER] = [0.5, 0.3];
// Of parties with dogs passing within MEETS meters, the chance their dogs greet as they walk on;
// seconds before either looks again.
const [PASSING, MEETS, SNIFFED] = [0.5, 4, 30];
// Throwing: seconds winding up (the throwing arm), meters far, radians off its way to either side
// (at least, at most), of throws that many into the water, seconds in the air, meters high, the
// hand's height, seconds one not fetched lies.
const [WIND, FAR, ASIDE, WET, AIR, HIGH, HAND, LIES] = [
  0.6,
  [8, 16],
  [0.4, 1.3],
  0.35,
  1.1,
  3.5,
  1.5,
  8,
];
// Running off: meters, seconds there; greeting: meters from the middle between them (by their
// size), seconds; together: meters.
const [RUN_OFF, STAY, NOSE, SNIFF, RUN_ON] = [[8, 22], [1, 4], 0.5, [2, 4], [12, 22]];
const PROBES = 6; // points along a way checked for water, trees and walls
const [TRUNK, TREES] = [0.6, 5]; // meters kept off a trunk; of the trunks' grid
const SINK = 0.35; // meters a dog swims under the water's surface, by its size
// Meters a second a dog trots back with what it fetched, runs back to its party otherwise.
const [HOME, RUSH] = [3, 4];
const PATIENCE = 8; // seconds one waits behind another standing before squeezing past
const THROWN = 12; // balls and sticks in the air or lying at once, at most
const random = ([a, b]) => a + Math.random() * (b - a);

// looks: { people, dogs } as the inner city's walkers (people taken, dogs replaced by DOGS);
// ground(x, z, y): the height walked on (src/walkers.js); heightAt(x, z): the ground's; zones,
// space: as the walkers take them; trunks(near): [x, z, radius] of the trees where near(x, z);
// open(x, y, z, tx, tz): whether one may walk straight there; kind(x, z): a promise of what the map
// is there ("water", …), null before the map is shown; danger: what the cyclists brake for.
// { meshes, members (on foot, for the cyclists), riderLoops (the cyclists', for the layer),
// update(dt, center, camera, people: as the cyclists take them), exhibits: the showroom's parties
// made }.
export function createLangeErlen(
  looks,
  ground,
  heightAt,
  zones,
  space,
  trunks,
  open,
  kind,
  danger,
) {
  // The trees round the ways, by TREES square.
  const [w0, e0, n0, s0] = [west - 50, east + 50, north - 50, south + 50];
  const around = trunks((x, z) => x > w0 && x < e0 && z > n0 && z < s0);
  const trees = new Map();
  const cell = (x, z) => Math.floor(x / TREES) * 65536 + Math.floor(z / TREES);
  for (const t of around) {
    const k = cell(t[0], t[1]);
    (trees.get(k) ?? trees.set(k, []).get(k)).push(t);
  }
  const treed = (x, z) => {
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const [tx, tz, r] of trees.get(cell(x, z) + i * 65536 + j) ?? [])
          if (Math.hypot(tx - x, tz - z) < r + TRUNK) return true;
    return false;
  };
  const all = { ...looks, dogs: DOGS, joggers: JOGGING.looks(16) };
  const walkers = createWalkers(
    null,
    0,
    0,
    all,
    ground,
    zones,
    (near) => around.filter(([x, z]) => near(x, z)),
    space,
    {
      loops: [tourOf(langeErlenWays)],
      ...{ count: COUNT, radius: RADIUS, spare: SPARE, pass: PASS, parties: PARTY, shares: SHARES },
      patience: PATIENCE,
      // A dog swimming: under the surface beyond where the water begins, going in over a meter.
      under({ errand: e, x, z, size }) {
        if (!e?.swim) return 0;
        return SINK * size * THREE.MathUtils.clamp(e.swim - Math.hypot(x - e.x, z - e.z), 0, 1);
      },
    },
  );
  const riders = createRunners([trailOf(langeErlenWays)], heightAt, danger, space, {
    bike: RIDERS,
    scooter: 0,
  });

  // Whether one at x, y, z may run straight to tx, tz: clear of trees and walls; a promise of
  // { swim: meters before tx, tz the water begins, 0 if none } if the map shows no water on its
  // way, or only on its last part when wet; null for no.
  function way(x, y, z, tx, tz, wet) {
    const points = Array.from({ length: PROBES }, (_, k) => [
      x + ((tx - x) * (k + 1)) / PROBES,
      z + ((tz - z) * (k + 1)) / PROBES,
    ]);
    if (points.some(([px, pz]) => treed(px, pz)) || !open(x, y, z, tx, tz)) return null;
    const asks = points.map(([px, pz]) => kind(px, pz));
    if (asks.some((ask) => !ask)) return null;
    return Promise.all(asks).then((kinds) => {
      const first = kinds.indexOf("water");
      if (first < 0) return { swim: 0 };
      if (!wet || first === 0 || kinds.slice(first).some((k) => k !== "water")) return null;
      return { swim: (Math.hypot(tx - x, tz - z) * (PROBES - first + 0.5)) / PROBES };
    });
  }

  // Balls and sticks thrown: in the air from its from to its to [x, y, z] for AIR seconds, then
  // lying there till fetched, at most LIES seconds.
  const material = new THREE.MeshLambertMaterial({ flatShading: true });
  const things = {
    ball: new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 6, 4), material.clone(), THROWN),
    stick: new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.05, 0.05, 1.1),
      material.clone(),
      THROWN,
    ),
  };
  things.ball.material.color.set(BALL);
  things.stick.material.color.set(STICK);
  for (const mesh of Object.values(things)) {
    mesh.count = 0;
    mesh.frustumCulled = false; // they fly
  }
  // As big as in the mouth of the dog fetching it (scale: its size and shape, the stick along z).
  const thrown = []; // { thing, from, to, t: seconds since thrown, spin, fetched, scale }
  const [matrix, turn, spot] = [
    new THREE.Matrix4(),
    new THREE.Euler(0, 0, 0, "YXZ"),
    new THREE.Vector3(),
  ];
  function fly(dt) {
    for (const t of thrown) t.t += dt;
    thrown.splice(0, thrown.length, ...thrown.filter((t) => !t.fetched && t.t < AIR + LIES));
    for (const mesh of Object.values(things)) mesh.count = 0;
    for (const t of thrown) {
      const mesh = things[t.thing];
      const f = Math.min(1, t.t / AIR);
      spot.lerpVectors(t.from, t.to, f).y += 4 * HIGH * f * (1 - f);
      turn.set(f < 1 ? t.t * 9 : 0, t.spin, 0); // tumbling, then lying along its way
      if (f === 1) spot.y += (t.thing === "stick" ? 0.03 : 0.055) * t.scale.y; // lying
      matrix.makeRotationFromEuler(turn).scale(t.scale).setPosition(spot);
      mesh.setMatrixAt(mesh.count++, matrix);
    }
    for (const mesh of Object.values(things)) mesh.instanceMatrix.needsUpdate = true;
  }

  const dogsOf = (w) => (w.dogs ??= w.party.filter((m) => m.me[0] === "dog"));
  const any = (list) => list[Math.floor(Math.random() * list.length)];
  const idle = (w) => !w.asking && !w.party.some((m) => m.errand);
  // A walker's party throws a ball or stick for one of its dogs: its first winds up facing where
  // it goes, then it flies, the dog runs after it, picks it up and keeps it till thrown again; a
  // dog carrying one is thrown that.
  function fetch(w) {
    const owner = w.party[0];
    const pup = dogsOf(w).find(carried) ?? any(dogsOf(w));
    const a = w.heading + (Math.random() < 0.5 ? -1 : 1) * random(ASIDE);
    const d = random(FAR);
    const [tx, tz] = [owner.x + d * Math.sin(a), owner.z + d * Math.cos(a)];
    const asked = way(owner.x, w.y, owner.z, tx, tz, Math.random() < WET);
    if (!asked) return;
    w.asking = true;
    asked.then((clear) => {
      w.asking = false;
      if (!clear) return;
      const thing = carried(pup) ?? (Math.random() < 0.5 ? "ball" : "stick");
      walkers.errand(owner, tx, tz, WIND, {
        ended() {
          // Not if its party was moved elsewhere meanwhile (src/walkers.js, appear).
          if (thrown.length >= THROWN || Math.hypot(tx - w.x, tz - w.z) > FAR[1] + 2) return;
          const from = new THREE.Vector3(owner.x, w.y + HAND, owner.z);
          const to = new THREE.Vector3(tx, heightAt(tx, tz), tz);
          const [x, y, z] = pup.look.shape ?? [1, 1, 1];
          const scale = new THREE.Vector3(z, y, x).multiplyScalar(pup.size);
          const t = { thing, from, to, t: 0, spin: a, fetched: false, scale };
          const went = walkers.errand(pup, tx, tz, 0, {
            ...clear,
            careful: true,
            on: true, // its party walking on, it brings it after them
            home: HOME,
            linger: 0.4,
            turned(m) {
              t.fetched = true;
              m.look = carrying(m.look, thing);
              m.errand.pose = null; // dressed anew
            },
          });
          if (!went) return;
          pup.look = carrying(pup.look, null);
          thrown.push(t);
        },
      });
    });
  }
  // One of a walker's dogs runs off and back, or two dogs (pups, of the parties meeting) run off
  // together, side by side.
  function runOff(w, pups, [near, far], linger, talk) {
    const [x, z] = [pups[0].x, pups[0].z];
    const a = w.heading + (Math.random() < 0.5 ? -1 : 1) * random([0.6, 2.5]);
    const d = random([near, far]);
    const [tx, tz] = [x + d * Math.sin(a), z + d * Math.cos(a)];
    const asked = way(x, w.y, z, tx, tz, false);
    if (!asked) return;
    w.asking = true;
    asked.then((clear) => {
      w.asking = false;
      if (!clear) return;
      const [ax, az] = [Math.cos(a) * 0.6, -Math.sin(a) * 0.6]; // beside each other
      pups.forEach((m, k) =>
        walkers.errand(m, tx + (k ? ax : -ax), tz + (k ? az : -az), 0, {
          ...{ linger, talk, careful: true, home: RUSH },
          on: !talk, // its party walks on, unless talking
        }),
      );
    });
  }
  // The dogs of two parties that met, nose to nose between them; more: as for errands.
  function greet(a, b, more = {}) {
    const [mx, mz] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
    const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const [ux, uz] = [((b.x - a.x) / d) * NOSE, ((b.z - a.z) / d) * NOSE];
    const linger = random(SNIFF);
    const size = (a.size + b.size) / 2;
    for (const [m, s] of [
      [a, -size],
      [b, size],
    ])
      walkers.errand(m, mx + ux * s, mz + uz * s, 0, {
        linger,
        talk: true,
        careful: true,
        ...more,
      });
  }
  // Each party with dogs, dt seconds on: playing as it comes (FETCH, OFF), greeting on meeting or
  // passing (PASSING).
  function play(dt) {
    for (const w of walkers.groups) {
      if (!w.loop || w.quiet || !dogsOf(w).length) continue;
      if (w.chat <= 0) w.greeted = false;
      else if (!w.greeted && w.talking && !w.talking.greeted) {
        w.greeted = w.talking.greeted = true;
        const [a, b] = [dogsOf(w), dogsOf(w.talking)].map((list) => list.find((m) => !m.errand));
        const r = Math.random();
        if (a && b && idle(w) && idle(w.talking))
          if (r < GREET) greet(a, b);
          else if (r < GREET + TOGETHER) runOff(w, [a, b], RUN_ON, random(STAY), true);
        continue;
      }
      if (w.chat > 0 || !idle(w)) continue;
      if ((w.sniffed = (w.sniffed ?? 0) - dt) <= 0) {
        const o = walkers.groups.find(
          (o) =>
            o !== w &&
            o.loop &&
            !o.quiet &&
            !(o.sniffed > 0) &&
            !(o.chat > 0) &&
            Math.abs(o.x - w.x) + Math.abs(o.z - w.z) < MEETS &&
            dogsOf(o).length &&
            idle(o),
        );
        if (o) {
          w.sniffed = o.sniffed = SNIFFED;
          if (Math.random() < PASSING)
            greet(any(dogsOf(w)), any(dogsOf(o)), { on: true, home: RUSH });
          continue;
        }
      }
      if (Math.random() < FETCH * dt) fetch(w);
      else if (Math.random() < OFF * dt) runOff(w, [any(dogsOf(w))], RUN_OFF, random(STAY), false);
    }
  }

  return {
    meshes: [...walkers.meshes, ...riders.meshes, ...Object.values(things)],
    members: walkers.members,
    riderLoops: riders.loops,
    update(dt, center, camera, people) {
      walkers.update(dt, center, camera);
      riders.update(dt, people);
      const shown = walkers.meshes[0].visible;
      for (const mesh of Object.values(things)) mesh.visible = shown;
      if (!shown) return;
      play(dt);
      fly(dt);
    },
    exhibits: {
      walkers: () => createParties(all, 4, SHOW.walkers),
      joggers: () => createParties(all, 1.6, SHOW.joggers),
      dogs: () => createParties(all, 1.6, SHOW.dogs),
    },
  };
}
