// lessons.js — Biblioteca de aprendizaje: lecciones y recomendaciones (Chess Coach, Fase 5)
// Los datos son puros (sin DOM). Cada jugada de ejemplo marcada 'good' o 'bad' se verifica con Stockfish (ver tools/verify-lessons.mjs):
//   good = pierde ≤ 6 puntos de probabilidad de ganar frente a la mejor; bad = pierde ≥ 15; info = no se verifica (respuesta forzada o ilustrativa).
// Cada ejemplo parte de la posición inicial (o de `fen`), juega `pre` sin mostrarlo como paso, y después recorre `steps`.

export const LEVELS = { 1: 'Principiante', 2: 'Intermedio' };
export const CATEGORIES = ['Principios de apertura', 'Aperturas', 'Tácticas', 'Estrategia', 'Medio juego', 'Patrones de mate', 'Seguridad del rey', 'Finales'];
const S = (san, note, kind = 'good') => ({ san, note, kind });

export const LESSONS = [
  {
    id: 'principios-apertura', title: 'Los tres principios de la apertura', category: 'Principios de apertura', level: 1, minutes: 5, themes: ['apertura'],
    goal: 'Saber qué hacer en las primeras jugadas sin memorizar teoría.',
    body: [
      'Una buena apertura sigue tres ideas: 1) controlar el centro (las casillas d4, e4, d5 y e5) con peones y piezas; 2) desarrollar los caballos y alfiles hacia casillas activas; 3) poner el rey a salvo, normalmente enrocando.',
      'Cada jugada de apertura debería cumplir alguna de esas tres ideas. Si una jugada no lo hace, pregúntate si de verdad es necesaria.',
      'Errores típicos: mover la misma pieza dos veces sin un motivo concreto, sacar la dama demasiado pronto (el rival la ataca mientras desarrolla sus piezas), mover muchos peones de los flancos y olvidar enrocar.'
    ],
    checklist: ['¿Esta jugada controla el centro o desarrolla una pieza?', '¿Ya sacaste caballos y alfiles antes de mover la dama?', '¿Puedes enrocar pronto?', '¿Moviste dos veces la misma pieza? ¿Había una razón concreta?'],
    examples: [{
      title: 'Una apertura sencilla que cumple las tres ideas', orientation: 'w', pre: [],
      steps: [
        S('e4', 'Ocupa el centro y abre camino al alfil y a la dama.'), S('e5', 'Las negras también toman el centro.'),
        S('Nf3', 'Desarrolla un caballo y ataca el peón e5.'), S('Nc6', 'Las negras defienden e5 y desarrollan una pieza.'),
        S('Bc4', 'Desarrolla el alfil hacia el centro del tablero, apuntando a f7.'), S('Bc5', 'Las negras responden con la misma idea.'),
        S('O-O', 'El rey queda a salvo y la torre se acerca al centro.'), S('Nf6', 'Desarrollo del segundo caballo negro.'),
        S('d3', 'Apoya el peón e4 y abre el camino al alfil de c1.'), S('O-O', 'Las negras también ponen su rey a salvo.')
      ]
    }]
  },
  {
    id: 'apertura-italiana', title: 'Tu primera apertura con blancas: la Italiana', category: 'Aperturas', level: 1, minutes: 6, themes: ['apertura'],
    goal: 'Aprender un plan sencillo de apertura con blancas, entendiendo el porqué de cada jugada.',
    body: [
      'La Italiana empieza con 1.e4 e5 2.Nf3 Nc6 3.Bc4. Desarrollas rápido y apuntas el alfil a f7, que al principio solo está defendida por el rey.',
      'Un plan tranquilo y fiable: preparar un centro sólido con c3 y d3, enrocar corto y llevar una torre a e1 para apoyar el peón e4. Después mejoras tus piezas con calma.',
      'No necesitas memorizar muchas variantes: entiende el plan. Si el rival se sale de lo conocido, vuelve a los tres principios de la apertura.'
    ],
    checklist: ['Desarrolla el caballo de f3 y el alfil de c4 antes de intentar atacar.', 'Prepara c3 y d3 para tener un centro sólido.', 'Enroca corto pronto.', 'No lances un ataque al rey con las piezas sin desarrollar.'],
    examples: [{
      title: 'El plan tranquilo de la Italiana', orientation: 'w', pre: [],
      steps: [
        S('e4', 'Centro y camino para el alfil y la dama.'), S('e5', 'Respuesta simétrica.'), S('Nf3', 'Desarrolla y ataca e5.'), S('Nc6', 'Defiende e5.'),
        S('Bc4', 'El alfil apunta a f7.'), S('Bc5', 'Las negras también apuntan a f2.'), S('c3', 'Prepara un centro fuerte con d3 o d4.'), S('Nf6', 'Desarrolla el segundo caballo.'),
        S('d3', 'Apoya el peón de e4 y abre el alfil de c1.'), S('d6', 'Las negras refuerzan e5 y abren su alfil de c8.'), S('O-O', 'El rey blanco se pone a salvo.'), S('O-O', 'El rey negro también.'),
        S('Re1', 'La torre apoya el peón e4.')
      ]
    }]
  },
  {
    id: 'defensa-caro-kann', title: 'Tu primera defensa con negras: la Caro-Kann', category: 'Aperturas', level: 1, minutes: 6, themes: ['apertura'],
    goal: 'Tener una respuesta sólida a 1.e4 con ideas fáciles de recordar.',
    body: [
      'La Caro-Kann empieza con 1.e4 c6. El peón de c6 prepara ...d5 para disputar el centro con el apoyo de ese peón.',
      'Una idea clásica: después de 3.Nc3 dxe4 4.Nxe4, las negras sacan el alfil de casillas blancas con ...Bf5 antes de cerrar su estructura con ...e6. Así el alfil no queda encerrado.',
      'Plan: cambiar el peón en e4, sacar el alfil, jugar ...e6 y desarrollar los caballos. Es una defensa sólida y fácil de entender.'
    ],
    checklist: ['Juega ...c6 y luego ...d5 para disputar el centro.', 'Saca el alfil de c8 antes de jugar ...e6.', 'Desarrolla los caballos y enroca.', 'Si el rival ataca con peones de flanco, revisa que tus piezas tengan casillas de retirada.'],
    examples: [{
      title: 'La línea principal con ...Bf5', orientation: 'b', pre: [],
      steps: [
        S('e4', 'Blancas ocupan el centro.'), S('c6', 'Prepara ...d5 con el apoyo del peón.'), S('d4', 'Blancas amplían el centro.'), S('d5', 'Las negras disputan el centro.'),
        S('Nc3', 'Blancas defienden e4 y desarrollan.'), S('dxe4', 'Las negras cambian el peón central.'), S('Nxe4', 'Blancas recuperan el peón.'),
        S('Bf5', 'El alfil sale antes de cerrar la estructura.'), S('Ng3', 'El caballo ataca al alfil.'), S('Bg6', 'El alfil se retira a una casilla segura.'),
        S('h4', 'Blancas amenazan h5 para molestar al alfil.'), S('h6', 'Las negras dan al alfil la casilla h7.'), S('Nf3', 'Blancas desarrollan.'), S('Nd7', 'Las negras desarrollan sin cerrar el juego.')
      ]
    }]
  },
  {
    id: 'piezas-sin-defender', title: 'Piezas sin defender: la regla de la revisión', category: 'Tácticas', level: 1, minutes: 5, themes: ['sinDefensa'],
    goal: 'Dejar de regalar piezas y empezar a ganar las que el rival deja sin defensa.',
    body: [
      'Una pieza «sin defender» (o «colgada») es una pieza atacada que ninguna otra protege: el rival la captura gratis.',
      'Antes de cada jugada, revisa tus piezas: ¿alguna está atacada? ¿está defendida? Y haz lo mismo con las del rival: sus piezas sin defender son tu oportunidad de ganar material.',
      'Cuidado con que tu propia jugada deje una pieza sin defensa: mover un defensor, o poner una pieza en una casilla atacada, son las formas más comunes de hacerlo.'
    ],
    checklist: ['Cuenta quién ataca cada una de tus piezas y quién la defiende.', 'Después de elegir tu jugada, vuelve a mirar: ¿dejó algo atacado y sin protección?', 'Busca piezas rivales sin defender: es la forma más sencilla de ganar material.'],
    examples: [
      { title: 'Ganar una pieza sin defender', orientation: 'w', pre: [], fen: '4k3/8/8/3b4/8/2N5/8/4K3 w - - 0 1', steps: [S('Nxd5', 'El alfil estaba atacado por el caballo y ningún compañero lo defendía: se gana gratis.')] },
      { title: 'Una jugada que deja la pieza colgada', orientation: 'b', pre: [], fen: '4k3/8/3n4/8/6P1/2B5/8/4K3 b - - 0 1', steps: [S('Nf5', 'El caballo va a una casilla atacada por el peón de g4 y sin defensa: ¡error!', 'bad'), S('gxf5', 'El peón captura el caballo gratis.')] }
    ]
  },
  {
    id: 'valor-y-cambios', title: 'El valor de las piezas y los cambios', category: 'Estrategia', level: 1, minutes: 6, themes: ['capturable'],
    goal: 'Saber cuándo un cambio te conviene y cuándo pierdes material aunque tu pieza esté defendida.',
    body: [
      'Valores aproximados: peón 1, caballo 3, alfil 3, torre 5, dama 9. El rey no se cambia.',
      'Cambiar una pieza cara por una barata pierde material, aunque la pieza esté defendida: si una torre captura un peón defendido, das 5 puntos a cambio de 1.',
      'Un peón que ataca a un caballo, un alfil, una torre o una dama es una amenaza seria: la pieza debe moverse, y si no lo hace, el peón la captura con ganancia.',
      'Antes de cada captura, suma lo que ganas y resta lo que pierdes. Cuando vas ganando material, los cambios de piezas suelen beneficiarte; cuando vas perdiendo, conviene evitarlos.'
    ],
    checklist: ['¿Quién ataca mi pieza? Si es una de menor valor, muévela: defenderla no basta.', 'Antes de capturar, cuenta: lo que gano menos lo que pierdo.', 'Si vas ganando material, busca cambios; si vas perdiendo, evítalos.'],
    examples: [
      { title: 'Un peón gana una pieza aunque esté defendida', orientation: 'w', pre: [], fen: '4k3/8/2p5/3n4/4P3/8/8/4K3 w - - 0 1', steps: [S('exd5', 'Un peón (1) captura un caballo (3).'), S('cxd5', 'Las negras recapturan, pero las blancas ya ganaron 2 puntos de material.', 'info')] },
      { title: 'Una torre por un peón es mal negocio', orientation: 'w', pre: [], fen: '4k3/8/2p5/3p4/8/8/8/3RK3 w - - 0 1', steps: [S('Rxd5', 'La torre (5) captura un peón (1) que estaba defendido: ¡pierde 4 puntos!', 'bad'), S('cxd5', 'El peón de c6 recupera la pieza.', 'info')] }
    ]
  },
  {
    id: 'amenazas-del-rival', title: '¿Qué amenaza mi rival?', category: 'Medio juego', level: 1, minutes: 6, themes: ['amenaza'],
    goal: 'Crear el hábito de revisar las amenazas del rival antes de mover.',
    body: [
      'Después de cada jugada del rival, antes de pensar en tu plan, pregúntate: ¿qué amenaza ahora? Busca sus jaques, sus capturas y los ataques a tus piezas.',
      'Una amenaza que ignoras suele costar material, o la partida.',
      'Para responder a una amenaza puedes: mover la pieza atacada, defenderla, bloquear el ataque, capturar a la pieza atacante o contraatacar con algo más fuerte.'
    ],
    checklist: ['¿Qué pieza mía ataca la última jugada del rival?', '¿Qué jaques y capturas tiene el rival ahora mismo?', '¿Mi jugada deja alguna amenaza sin atender?'],
    examples: [
      { title: 'Ignorar un ataque de peón', orientation: 'b', pre: [], fen: '4k3/pp3ppp/8/3n4/4P3/8/PP3PPP/4K3 b - - 0 1', steps: [S('Ke7', 'Las negras no ven que el peón de e4 ataca su caballo (lo correcto era mover el caballo, por ejemplo ...Nb6).', 'bad'), S('exd5', 'El peón gana el caballo.')] },
      { title: 'Ignorar una amenaza de mate', orientation: 'b', pre: ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5'], steps: [S('Nf6', 'No ve que la dama y el alfil apuntan a f7.', 'bad'), S('Qxf7#', 'Mate: la dama captura f7, protegida por el alfil.')] },
      { title: 'Ver la amenaza y defenderse bien', orientation: 'b', pre: ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5'], steps: [S('g6', 'El peón ataca a la dama y evita el mate en f7.'), S('Qf3', 'La dama se retira.', 'info'), S('Nf6', 'Las negras desarrollan una pieza con tranquilidad.')] }
    ]
  },
  {
    id: 'jaques-capturas-amenazas', title: 'Jaques, capturas y amenazas', category: 'Tácticas', level: 2, minutes: 7, themes: ['tactica'],
    goal: 'Tener una rutina para no dejar pasar tácticas.',
    body: [
      'Antes de cada jugada revisa, en este orden: 1) Jaques: ¿puedo dar jaque? ¿Alguno es mate o gana algo? 2) Capturas: ¿hay piezas rivales sin defender o que pueda ganar con ventaja? 3) Amenazas: ¿qué puedo atacar para obligar al rival a ceder algo?',
      'Después haz lo mismo con las jugadas del rival: sus jaques, capturas y amenazas. Esta rutina evita la mayoría de las tácticas que se dejan pasar, tanto las tuyas como las del rival.',
      'No hace falta calcular mucho: la mayoría de las tácticas simples aparecen en la primera mirada si miras en el orden correcto.'
    ],
    checklist: ['Jaques: ¿alguno es mate o gana material?', 'Capturas: ¿qué piezas están sin defender?', 'Amenazas: ¿qué ataque obliga al rival a ceder algo?', 'Repite el análisis desde el punto de vista del rival.'],
    examples: [
      { title: 'Captura: la dama estaba sin defender', orientation: 'w', pre: [], fen: '4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1', steps: [S('Rxd5', 'La dama rival estaba atacada por la torre y sin defensa.')] },
      { title: 'Jaque que es mate', orientation: 'w', pre: [], fen: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', steps: [S('Qg7#', 'Mate: el rey blanco protege a la dama, así que el rey negro no puede capturarla.')] }
    ]
  },
  {
    id: 'la-horquilla', title: 'La horquilla', category: 'Tácticas', level: 2, minutes: 6, themes: ['tactica'],
    goal: 'Reconocer y ejecutar horquillas, sobre todo con el caballo.',
    body: [
      'Una horquilla es una jugada en la que una sola pieza ataca dos o más piezas rivales a la vez. El rival solo puede salvar una.',
      'Los caballos son especialistas: atacan en forma de L y no se les puede bloquear. La horquilla más fuerte ataca al rey, porque el rival está obligado a responder al jaque y pierde la otra pieza.',
      'Busca casillas donde tu caballo ataque a dos piezas valiosas (rey, dama, torres) y donde no pueda ser capturado. Y revisa también si el rival puede hacerte una horquilla a ti.'
    ],
    checklist: ['¿Puede mi caballo (o mi dama) atacar dos piezas a la vez?', '¿La casilla de la horquilla está protegida por el rival?', '¿Hay un jaque que fuerce la respuesta del rival?', '¿Tiene el rival una horquilla contra mis piezas?'],
    examples: [{
      title: 'La horquilla real', orientation: 'w', pre: [], fen: 'r3k3/8/4N3/8/8/8/8/4K3 w - - 0 1',
      steps: [S('Nc7+', 'El caballo da jaque al rey y ataca también la torre de a8.'), S('Kd7', 'El rey debe moverse.', 'info'), S('Nxa8', 'El caballo captura la torre: se ganó una torre con una sola jugada.', 'info')]
    }]
  },
  {
    id: 'la-clavada', title: 'La clavada', category: 'Tácticas', level: 2, minutes: 6, themes: ['tactica'],
    goal: 'Entender qué es una clavada y cómo aprovecharla.',
    body: [
      'Una clavada ocurre cuando una pieza no puede (o no conviene que) moverse porque dejaría expuesta a otra pieza más valiosa que está detrás. Alfiles, torres y damas pueden clavar.',
      'Si la pieza de atrás es el rey, la clavada es absoluta: la pieza clavada no puede moverse legalmente.',
      'Para aprovechar una clavada, ataca la pieza clavada con más atacantes que defensores. Como no puede escapar, suele caer.'
    ],
    checklist: ['¿Hay una pieza rival alineada con su rey o con una pieza más valiosa?', 'Si está clavada, ¿puedo atacarla otra vez?', '¿Tengo yo alguna pieza clavada? Cuidado con moverla o con dejarla sin defensa.'],
    examples: [{
      title: 'Atacar la pieza clavada', orientation: 'w', pre: [], fen: '4k3/4n3/8/6B1/8/8/4R3/4K3 w - - 0 1',
      steps: [S('Rxe7+', 'El caballo estaba clavado por la torre contra el rey. La torre lo captura con jaque, y el rey no puede recapturar porque el alfil protege e7.')]
    }]
  },
  {
    id: 'mates-basicos', title: 'Mates básicos: el pasillo y dama con rey', category: 'Patrones de mate', level: 1, minutes: 5, themes: [],
    goal: 'Reconocer los dos patrones de mate más comunes para darlos y para evitarlos.',
    body: [
      'Mate del pasillo: el rey está en su última fila, bloqueado por sus propios peones, y una torre o una dama da jaque en esa fila. Para evitarlo, abre una casilla de escape moviendo un peón delante del rey (por ejemplo h3 o g3), o mantén una torre defendiendo esa fila.',
      'Mate de dama y rey: la dama da jaque protegida por el rey, así que el rey rival no puede capturarla. Es el patrón más frecuente de mate con pocas piezas.',
      'Antes de mover, mira siempre si el rival tiene un jaque que sea mate, y revisa si tú tienes uno.'
    ],
    checklist: ['¿Tiene mi rey una casilla de escape (un hueco en los peones)?', '¿Puede una torre o dama rival entrar en mi última fila?', 'Antes de mover, ¿el rival tiene algún jaque que sea mate?', 'Al atacar: ¿la pieza que da jaque está protegida?'],
    examples: [
      { title: 'Mate del pasillo', orientation: 'w', pre: [], fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', steps: [S('Ra8#', 'El rey negro está encerrado por sus propios peones y la torre da jaque en la última fila.')] },
      { title: 'Mate de dama y rey', orientation: 'w', pre: [], fen: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', steps: [S('Qg7#', 'La dama da mate, protegida por el rey.')] }
    ]
  },
  {
    id: 'seguridad-del-rey', title: 'Seguridad del rey: enroca y no debilites', category: 'Seguridad del rey', level: 1, minutes: 5, themes: [],
    goal: 'Mantener tu rey a salvo y evitar las debilidades que dan mates rápidos.',
    body: [
      'El rey es vulnerable en el centro mientras haya muchas piezas en el tablero. Enroca pronto: pones el rey a salvo y activas una torre.',
      'No muevas sin necesidad los peones delante de tu rey, sobre todo f y g (f2/g2 o f7/g7): crean huecos por donde entran las piezas rivales.',
      'Ejemplo extremo: el «mate del loco», la partida más corta posible. Las blancas debilitan su rey con 1.f3 y 2.g4, y la dama negra da mate en una jugada.'
    ],
    checklist: ['¿Puedo enrocar ya? Si no, ¿qué me falta?', '¿Mi jugada debilita los peones delante del rey?', '¿Hay líneas abiertas hacia mi rey?'],
    examples: [
      { title: 'El mate del loco', orientation: 'w', pre: [], steps: [S('f3', 'Debilita la diagonal del rey.', 'info'), S('e5', 'Las negras ocupan el centro.', 'info'), S('g4', 'Abre aún más la posición del rey blanco: ¡error!', 'bad'), S('Qh4#', 'Mate: la dama entra por la diagonal que quedó abierta.')] },
      { title: 'Enrocar pronto', orientation: 'w', pre: [], steps: [S('e4', 'Centro.'), S('e5', 'Centro.'), S('Nf3', 'Desarrolla.'), S('Nc6', 'Desarrolla.'), S('Bc4', 'Desarrolla.'), S('Nf6', 'Desarrolla.'), S('O-O', 'El rey queda a salvo y la torre se activa.')] }
    ]
  },
  {
    id: 'finales-rey-peon', title: 'Finales: el rey activo y las casillas clave', category: 'Finales', level: 2, minutes: 8, themes: ['final'],
    goal: 'Entender por qué en los finales el rey es una pieza activa y cómo se juega rey y peón contra rey.',
    body: [
      'En los finales casi no quedan piezas, así que el rey deja de ser una pieza débil y se convierte en una pieza fuerte. Llévalo al centro y úsalo.',
      'En rey y peón contra rey, lo que importa son las casillas clave delante del peón. Si el rey del bando fuerte llega a una casilla clave, el peón se corona; si el defensor las ocupa, hay tablas.',
      'No tengas prisa por empujar el peón: primero lleva el rey. Y cuenta las jugadas: en los finales cada paso importa.'
    ],
    checklist: ['Activa tu rey: en el final es una pieza fuerte.', 'Si defiendes: ocupa las casillas clave delante del peón rival.', 'Si atacas: lleva el rey delante del peón antes de empujarlo.', 'Cuenta las jugadas: ¿quién llega antes?'],
    examples: [
      { title: 'El defensor ocupa la casilla clave', orientation: 'b', pre: [], fen: '8/8/4k3/8/3PK3/8/8/8 b - - 0 1', steps: [S('Kd6', 'El rey negro ocupa una casilla clave delante del peón y controla e5: las blancas no pueden avanzar el rey.')] },
      { title: 'Retroceder pierde la partida', orientation: 'b', pre: [], fen: '8/8/4k3/8/3PK3/8/8/8 b - - 0 1', steps: [S('Ke7', 'El rey negro retrocede y deja la casilla clave a las blancas: ¡error!', 'bad'), S('Ke5', 'El rey blanco entra a la casilla clave y el peón se corona.')] },
      { title: 'El rey va delante del peón', orientation: 'w', pre: [], fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', steps: [S('Kf6', 'Con el rey en la sexta fila y delante del peón, el peón se corona.')] }
    ]
  }
];

export const byId = id => LESSONS.find(l => l.id === id) || null;
export const lessonsForTheme = theme => LESSONS.filter(l => l.themes.includes(theme));
export const THEMES_WITH_LESSON = [...new Set(LESSONS.flatMap(l => l.themes))];
const HEURISTIC = ['apertura', 'final']; // detección por heurística, no por comprobación del motor

// Recomendaciones personales. Solo con datos reales: partidas analizadas guardadas y resultados de ejercicios.
//  patternGames: {tema: nº de partidas con ese patrón}; totalGames; mastery: {tema: {n, mastery}} (de themeStats); read: Set de ids leídos
export function recommend({ patternGames = {}, totalGames = 0, mastery = {}, read = new Set(), max = 3 }) {
  const out = [];
  for (const theme of THEMES_WITH_LESSON) {
    const pg = patternGames[theme] || 0, st = mastery[theme], weak = !!(st && st.n >= 3 && st.mastery < 0.6);
    if (!pg && !weak) continue;
    const reasons = [];
    if (pg) reasons.push(`Apareció en ${pg} de tus ${totalGames} partida${totalGames === 1 ? '' : 's'} analizada${totalGames === 1 ? '' : 's'}${HEURISTIC.includes(theme) ? ' (detección heurística)' : ''}.`);
    if (weak) reasons.push(`En los ejercicios de este tema aciertas el ${Math.round(st.mastery * 100)}%.`);
    const score = (totalGames ? pg / totalGames : 0) * 3 + (st && st.n >= 3 ? (1 - st.mastery) * 2 : 0);
    const list = lessonsForTheme(theme).slice().sort((a, b) => a.level - b.level);
    const pick = list.find(l => !read.has(l.id)) || list[0];
    out.push({ theme, lessonId: pick.id, review: read.has(pick.id), reasons, score });
  }
  return out.sort((a, b) => b.score - a.score || (a.theme < b.theme ? -1 : 1)).slice(0, max);
}
