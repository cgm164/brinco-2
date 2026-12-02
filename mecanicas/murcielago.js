/*
 * MECÁNICA · Murciélago (letra V, de «vampiro»)
 *
 * Duerme colgado boca abajo (con «z z» encima). Cuando te acercas, se
 * despierta: aparece un «!» y suena un aviso. Después te persigue volando en
 * ondas, más despacio que tú, sin alejarse mucho de su sitio.
 *
 *   - Si lo tocas, pierdes una vida.
 *   - Si le caes encima, desaparece y rebotas.
 *   - Si te mueres, los murciélagos que queden vuelven a dormirse en su sitio.
 *
 * Ponlo justo debajo del techo para que quede colgado.
 *
 * Accesibilidad: el aviso de despertar se ve («!» y ojos abiertos) además de
 * sonar. Con «reducir movimiento» activado, las alas no aletean y las «z» no
 * flotan.
 */
(function () {
  const T = Juego.T;
  const DESPIERTA_A = 5 * T; // distancia (en horizontal) a la que se despierta
  const ALCANCE = 6 * T; // lo más lejos que se aleja de su sitio
  const BAJA_HASTA = 8 * T; // lo más abajo que vuela desde su sitio
  const VELOCIDAD = 80; // píxeles por segundo (la jugadora corre a 270)
  const AVISO = 0.6; // segundos que se queda con el «!» antes de volar

  const calma = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)");
  const pocoMovimiento = () => !!(calma && calma.matches);

  function dormir(m) {
    m.x = m.origenX;
    m.y = m.origenY;
    m.altura = m.origenY;
    m.estado = "dormido";
    m.reloj = 0;
  }

  function hayRoca(x, y) {
    return Juego.casilla(Math.floor(x / T), Math.floor(y / T)) === "#";
  }

  Juego.registrarElemento("V", {
    crear: (x, y) => {
      const m = { w: 24, h: 16, origenX: x + 4, origenY: y + 2 };
      dormir(m);
      return m;
    },

    actualizar(m, dt, J) {
      const j = J.jugadora;
      const centroJ = j.x + j.w / 2;
      m.reloj += dt;

      if (m.estado === "dormido") {
        const cerca = Math.abs(centroJ - (m.x + m.w / 2)) < DESPIERTA_A;
        const debajo = j.y > m.y - T;
        if (cerca && debajo) {
          m.estado = "alerta";
          m.reloj = 0;
          J.sonido("golpe");
        }
        return;
      }

      if (m.estado === "alerta") {
        if (m.reloj > AVISO) {
          m.estado = "volando";
          m.reloj = 0;
        }
        return;
      }

      // Volando: va hacia la jugadora en horizontal…
      const objetivoX = Math.max(m.origenX - ALCANCE, Math.min(m.origenX + ALCANCE, centroJ - m.w / 2));
      const pasoX = Math.sign(objetivoX - m.x) * Math.min(Math.abs(objetivoX - m.x), VELOCIDAD * dt);
      // …y baja poco a poco hasta la altura de su cabeza, haciendo ondas.
      const objetivoY = Math.max(m.origenY + T, Math.min(m.origenY + BAJA_HASTA, j.y - 12));
      m.altura += Math.sign(objetivoY - m.altura) * Math.min(Math.abs(objetivoY - m.altura), 60 * dt);
      const nuevaY = m.altura + Math.sin(m.reloj * 2.5) * 28;

      // No atraviesa la roca.
      const nuevaX = m.x + pasoX;
      if (!hayRoca(nuevaX + (pasoX > 0 ? m.w : 0), m.y + m.h / 2)) m.x = nuevaX;
      if (!hayRoca(m.x + m.w / 2, nuevaY + m.h) && !hayRoca(m.x + m.w / 2, nuevaY)) m.y = nuevaY;
      m.mira = Math.sign(centroJ - (m.x + m.w / 2)) || 1;
    },

    tocar(m, jugadora, J) {
      const pies = jugadora.y + jugadora.h;
      const caeEncima = jugadora.vy > 0 && pies < m.y + m.h / 2 + 6;
      if (caeEncima) {
        m.viva = false;
        J.saltar(J.ajustes.salto * 0.75);
        J.sonido("rebote");
        J.particulas(m.x + m.w / 2, m.y + m.h / 2, "#C8B8FF", 16);
      } else {
        J.morir();
      }
    },

    dibujar(ctx, m, t) {
      const cx = m.x + m.w / 2;
      const cy = m.y + m.h / 2;
      const quieto = pocoMovimiento();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#E8E0FF"; // borde claro: se ve en fondos oscuros
      ctx.fillStyle = "#3A2A57";

      if (m.estado === "dormido") {
        // Colgado boca abajo, con las alas plegadas
        ctx.strokeStyle = "#E8E0FF";
        ctx.beginPath();
        ctx.moveTo(cx, m.origenY - 2);
        ctx.lineTo(cx, m.y + 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(cx, cy + 2, 8, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Ojos cerrados (rayas)
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy + 6);
        ctx.lineTo(cx - 1, cy + 6);
        ctx.moveTo(cx + 1, cy + 6);
        ctx.lineTo(cx + 5, cy + 6);
        ctx.stroke();
        // z z
        const sube = quieto ? 0 : (t * 10) % 8;
        ctx.fillStyle = "#E8E0FF";
        ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
        ctx.fillText("z", cx + 10, m.y + 2 - sube);
        ctx.fillText("z", cx + 16, m.y - 8 - sube);
        return;
      }

      // Alas (aletean salvo con «reducir movimiento»)
      const aleteo = quieto ? 0.5 : (Math.sin(t * 18) + 1) / 2;
      const puntaY = cy - 4 + aleteo * 14;
      [-1, 1].forEach((lado) => {
        ctx.beginPath();
        ctx.moveTo(cx + lado * 5, cy - 2);
        ctx.lineTo(cx + lado * 20, puntaY - 6);
        ctx.lineTo(cx + lado * 16, puntaY + 2);
        ctx.lineTo(cx + lado * 11, puntaY - 1);
        ctx.lineTo(cx + lado * 6, cy + 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });

      // Cuerpo y orejas
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy - 6);
      ctx.lineTo(cx - 4, cy - 12);
      ctx.lineTo(cx - 1, cy - 7);
      ctx.lineTo(cx + 1, cy - 7);
      ctx.lineTo(cx + 4, cy - 12);
      ctx.lineTo(cx + 6, cy - 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy, 8, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Ojos abiertos (círculos), mirando hacia la jugadora
      const mira = (m.mira || 1) * 1.5;
      ctx.fillStyle = "#FFD23F";
      [-3, 3].forEach((dx) => {
        ctx.beginPath();
        ctx.arc(cx + dx + mira, cy - 1, 2.6, 0, Math.PI * 2);
        ctx.fill();
      });
      // Colmillos
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(cx - 3, cy + 4, 2, 3);
      ctx.fillRect(cx + 1, cy + 4, 2, 3);

      // «!» mientras se despierta
      if (m.estado === "alerta") {
        ctx.font = "bold 22px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#1B1F3B";
        ctx.strokeText("!", cx, m.y - 10);
        ctx.fillStyle = "#FFD23F";
        ctx.fillText("!", cx, m.y - 10);
      }
    },
  });

  // Al morir, los murciélagos que quedan vuelven a dormir en su sitio.
  Juego.al("muerte", () => {
    Juego.cosas.forEach((c) => {
      if (c.tipo === "V" && c.viva) dormir(c);
    });
  });
})();
