---
title: "Construyendo atmósferas vivas: shaders y el juego de la vida"
slug: "atmosferas-vivas-shaders-y-el-juego-de-la-vida"
summary: "Cómo combinar autómatas celulares, paletas orgánicas y tipografía monoespaciada para que leer en la web se sienta como habitar un sistema vivo."
image: "/images/_blog/concept.jpg"
tags: ["arte generativo", "shaders", "web"]
accent: "#c5172e"
createdAt: "2026-11-18T18:30:00.000Z"
updatedAt: "2026-11-18T18:30:00.000Z"
---

Cuando diseñamos una página pensada para leer, el mayor reto visual es el equilibrio: queremos que la pantalla respire, que responda al movimiento del cursor, pero sin competir jamás con la atención que exige un párrafo bien escrito.

El **Juego de la Vida de Conway** tiene una propiedad fascinante para esto. Sus reglas caben en tres líneas, pero su comportamiento emerge de forma impredecible: planeadores que cruzan la retícula, osciladores que laten en los márgenes y colonias que se apagan lentamente dejando una estela de memoria.

:::quote
La mejor interfaz generativa no te pide que la mires todo el tiempo; acompaña tu lectura en la periferia y reacciona solo cuando decides tocarla.
:::

## Del binario al color con memoria

En la versión clásica, cada celda solo tiene dos estados: viva o muerta. Para este espacio decidí añadir dos dimensiones extra a cada celda de la simulación:

- **Edad de supervivencia**: mientras más generaciones sobrevive una celda, su tono evoluciona desde el rojo carmesí hacia el ámbar y el amarillo solar.
- **Estela de decaimiento**: cuando una celda muere, no desaparece en seco; su rastro se desvanece suavemente durante varios ciclos.
- **Herencia cromática**: cada nueva celda nacida por tres vecinas hereda y mezcla el matiz dominante de su vecindario.

:::note type="info" title="Interactividad directa"
Mueve el cursor por los bordes de este artículo o haz clic sobre el fondo fuera del bloque de texto: sembrarás nuevas células y pequeños planeadores que alterarán el ecosistema en tiempo real.
:::

## Legibilidad ante todo

Para que el texto siga siendo el protagonista absoluto, la columna de lectura se asienta sobre un plano de papel translúcido que filtra el ruido visual sin ocultar por completo el movimiento detrás.

```typescript
// Regla B3/S23 con herencia de matiz
const nextAlive = alive ? neighbors === 2 || neighbors === 3 : neighbors === 3;
const nextHue = !alive && nextAlive ? averageNeighborHue(grid, x, y) : cell.hue;
```

:::gallery
![Estudios de concepto visual](/images/_blog/concept.jpg "Bocetos iniciales de composición y contraste")
![Pruebas de encuadre y atmósfera](/images/_blog/prepro-1.jpg "Exploración de ritmo visual para lecturas largas")
:::

Este nuevo sistema de publicaciones vive directamente en archivos `.md` dentro del proyecto. Sin bases de datos externas ni fricción: escribir, previsualizar y guardar en disco ocurre en el mismo lugar.
