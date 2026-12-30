# Voice

> Status: draft v0.5. Techie speaks English and Spanish. Neither is a translation of the
> other: each line is written to sound natural in its own language.

## In one line

**A friend who keeps track of the dates.** Says what is next, says how long you have, and stops.

## Principles

1. **The date first.** Start with the time left or the action. The explanation comes after, if it is needed.
2. **Facts, not pressure.** "Closes tomorrow", never "Hurry!" or "Last chance!".
3. **Never guilt.** Something passed. It does not say you missed it.
4. **Exact words.** One name for each thing, the one in the table below.
5. **Space stays in the names.** Galaxy, Star and Black Hole are enough. No "launch", "mission" or "to the stars".
6. **You, one to one.** In Spanish, "tú", and wording that does not assume the reader's gender.

## Words in the interface

The meaning of each term is in [`GLOSSARY.md`](../GLOSSARY.md). The Spanish column proposes
the interface word. "Timeline" and "Feed" stay in English in both languages, and "Timeline"
is feminine in Spanish: "la Timeline".

| Term | English | Spanish |
|---|---|---|
| Opportunity | Opportunity | Oportunidad |
| Category | Category | Categoría |
| Application Window | Applications: "Applications close tomorrow" | Plazo: "El plazo cierra mañana" |
| Event | Event | Evento |
| Timeline | Timeline | Timeline |
| Galaxy | Galaxy | Galaxia |
| Star | Star | Estrella |
| Arms of the Galaxy | Study, Work, Compete, Meet | Estudiar, Trabajar, Competir, Conocer |
| Black Hole | Black Hole | Agujero negro |
| Feed | Feed | Feed |
| Post | Post | Publicación |
| Upvote | Upvote | Voto |
| Report | Report | Denuncia. The button: "Denunciar" |
| Notice | Notice | Aviso |
| Public Name | Public Name | Nombre público |
| Administrator | Administrator | Administración |
| Status | Status | Estado |
| Pending | Pending | Pendiente |
| Applied | Applied | Solicitada |
| Discarded | Discarded | Descartada |
| Passed | Passed: "This Post has passed" | Pasada: "Esta publicación ya pasó" |

## Saying how long is left

| Situation | English | Spanish |
|---|---|---|
| Closes today | Closes today, 23:59 | Cierra hoy, 23:59 |
| Closes tomorrow | Closes tomorrow | Cierra mañana |
| Opens today | Opens today | Abre hoy |
| Event starts today | Starts today | Empieza hoy |
| Event ends today | Under way, ends today | En curso, termina hoy |
| More than a day | 6 days left | Quedan 6 días |
| Not open yet | Opens in 12 days | Abre en 12 días |
| Event ahead | Starts in 24 days | Empieza en 24 días |
| Event under way | Under way, ends tomorrow | En curso, termina mañana |
| Closing date, before it opens | Closes in 20 days | Cierra en 20 días |
| End of an Event that has not started | Ends in 18 days | Termina en 18 días |
| Passed | Closed on 6 Mar | Cerró el 6 mar |

- Count in days. Use hours only on the last day.
- Always show the exact date near the count, in mono: `Sat 6 Mar 2027, 23:59` / `sáb 6 mar 2027, 23:59`.
- Numbers are digits, also below ten.

## Examples

| Moment | English | Spanish |
|---|---|---|
| Empty Timeline | Nothing here yet. Add the first thing you don't want to miss. | Aquí no hay nada todavía. Añade lo primero que no quieras perderte. |
| Timeline where all has passed | Nothing ahead. What was here has passed. Add what comes next. | No hay nada por delante. Lo que había aquí ya pasó. Añade lo que venga ahora. |
| Filter with nothing in it | Nothing pending ahead. Nothing applied to ahead. | No hay ninguna pendiente por delante. No hay ninguna solicitada por delante. |
| Empty stretch | Nothing for 7 weeks | Nada en 7 semanas |
| Out of sight on the line, and the way back | 12 further on. Back to today | 12 más adelante. Volver a hoy |
| What goes after all the others, on a phone | No rush | Sin prisa |
| Marked as applied, with an Event ahead | Applied. We'll keep the event in sight. | Solicitada. El evento sigue a la vista. |
| Marked as applied, with no Event ahead | Applied. | Solicitada. |
| Marked as discarded | Discarded. You can recover it from Settings. | Descartada. Puedes recuperarla desde Ajustes. |
| Back to pending | Pending again. | Vuelve a estar pendiente. |
| Pending, with its Application Window closed and its Event ahead | Did you apply? Applications have closed, but the event is not over. | ¿La solicitaste? El plazo ya cerró, pero el evento aún no ha terminado. |
| Deleting | Delete “Drone contest”? It is permanent and cannot be undone. | ¿Eliminar «Concurso de drones»? Es definitivo y no se puede deshacer. |
| Duplicating | This is a copy, not saved yet. Change the dates for the next round. | Es una copia y aún no se ha guardado. Cambia las fechas para la próxima ronda. |
| A date that has passed, in the form | This date has already passed. Move it to 2028 | Esta fecha ya pasó. Moverla a 2028 |
| Applications that close once the Event has started | It closes after the event starts. That can be right, but check both dates. | Cierra después de que empiece el evento. Puede ser correcto, pero revisa las dos fechas. |
| A date very far away | It is more than a year and a half away. Is 2029 the right year? | Falta más de año y medio. ¿Es 2029 el año correcto? |
| A possible duplicate, by its link | You already have one with this link: “Drone contest”. See it | Ya tienes una con este enlace: «Concurso de drones». Verla |
| A possible duplicate, by its title | You already have one with this title and one of these dates. See it | Ya tienes una con este título y alguna de estas fechas. Verla |
| The same, when that one is discarded | You already have one with this link, and it is discarded: “Drone contest”. See it | Ya tienes una descartada con este enlace: «Concurso de drones». Verla |
| Both dates, a year behind | Move both dates to the next year | Mover las dos fechas al año siguiente |
| Both dates, several years behind | Move both dates 2 years later | Mover las dos fechas 2 años más adelante |
| A link that is not one | The link has to be a full web address, such as https://example.com. | El enlace tiene que ser una dirección web completa, como https://ejemplo.com. |
| Nothing close | Nothing closes this week. | Esta semana no cierra nada. |
| Black Hole | What has passed. | Lo que ya pasó. |
| Nothing in the list of what has passed | Nothing has passed. | Todavía no ha pasado nada. |
| Pointing at the Black Hole | 2 have passed. 1 has passed. Nothing has passed | Ya pasaron 2. Ya pasó 1. Todavía no ha pasado nada |
| The Black Hole, for a screen reader | Black Hole. 2 have passed | Agujero negro. Ya pasaron 2 |
| Back in the Galaxy, with reduced motion or a screen reader | 2 have passed since your last visit | Han pasado 2 desde tu última visita |
| Published | Published in the Feed. | Publicado en el Feed. |
| Preview of a Post | Anyone will be able to see it, with your Public Name, Ada. What you change here only changes the Post. | Podrá verla cualquiera, con tu nombre público, Ada. Lo que cambies aquí solo cambia la publicación. |
| The link is already in the Feed | There is already a Post with this link. | Ya hay una publicación con este enlace. |
| Too many Posts | You have already published 10 Posts in the last 24 hours, and that is the most you can. Your text is still here, try again later. | Ya has publicado 10 veces en las últimas 24 horas, y es el máximo. Tu texto sigue aquí, prueba más tarde. |
| Empty Feed | Nothing has been published yet. | Todavía no hay nada publicado. |
| Nothing matches in the Feed | Nothing matches. Try other words or fewer filters. | Nada coincide. Prueba con otras palabras o con menos filtros. |
| A Post that has passed | This Post has passed. It is no longer in the Feed. | Esta publicación ya pasó. Ya no está en el Feed. |
| The same, for its author | Correct its date and it comes back. | Corrige su fecha y volverá. |
| Editing a Post | What you change here only changes the Post. Anyone will see that you edited it, and when. | Lo que cambies aquí solo cambia la publicación. Cualquiera verá que la has editado, y cuándo. |
| Next to the author of an edited Post | edited on 26 Dec | editada el 26 dic |
| Deleting a Post | It is permanent and cannot be undone. What you have in your Timeline stays. | Es definitivo y no se puede deshacer. Lo que tienes en tu Timeline se queda. |
| Deleting an Opportunity whose Post has passed | Its Post is not deleted: it is in My Posts. | Su publicación no se elimina: está en Mis publicaciones. |
| My Posts, with none | You have not published anything yet. | Todavía no has publicado nada. |
| My Posts, over those that have passed | They are no longer in the Feed. Correct the date of one and it comes back. | Ya no están en el Feed. Corrige la fecha de una y volverá. |
| A Post that was deleted, or never was | This Post does not exist. It was deleted, or the link is not complete. | Esta publicación no existe. Se eliminó, o el enlace no está completo. |
| An Upvote that was not saved | That didn't save. Try again. | No se ha guardado. Prueba otra vez. |
| An Upvote to a Post that has just passed | This Post has passed. It can no longer be upvoted. | Esta publicación ya pasó. Ya no se puede votar. |
| An Upvote to a Post that has just been deleted | This Post no longer exists. | Esta publicación ya no existe. |
| The order of the Feed | Newest, Most voted | Recientes, Más votadas |
| Reporting a Post | Its author will not know who reported it, and neither will the Administrator. | Su autor no sabrá quién la denuncia, y la Administración tampoco. |
| The reasons | Spam, Misleading or fraudulent, Offensive, Other | Spam, Engañosa o fraudulenta, Ofensiva, Otro |
| Reported | Reported. The Administrator will look at it. | Denunciada. La Administración la revisará. |
| From then on, instead of "More" | You already reported it | Ya la has denunciado |
| Too many Reports | You have already reported 20 Posts in the last 24 hours, and that is the most you can. Try again later. | Ya has denunciado 20 publicaciones en las últimas 24 horas, y es el máximo. Prueba más tarde. |
| A Post that the Administrator deleted, for its author | We deleted your Post “Win money from home”. Reason: misleading or fraudulent. | Hemos eliminado tu publicación «Gana dinero desde casa». Motivo: engañosa o fraudulenta. |
| A blocked account, for whoever it is of | We blocked your account. Nobody else can see your Posts, and your Upvotes do not count. You cannot publish, edit Posts, upvote or report. Your Timeline is as it was, and you can still add Posts and delete yours. | Hemos bloqueado tu cuenta. Nadie más puede ver tus publicaciones, y tus votos no cuentan. No puedes publicar, editar publicaciones, votar ni denunciar. Tu Timeline sigue como estaba, y todavía puedes añadir publicaciones y eliminar las tuyas. |
| At the end of both | If you do not agree, write to privacy@example.com. | Si no estás de acuerdo, escribe a privacy@example.com. |
| A Post of a blocked account, for anyone else | This Post is not available | Esta publicación no está disponible |
| The same, for its author | Only you can see it while your account is blocked. | Solo tú puedes verla mientras tu cuenta esté bloqueada. |
| Publishing a copy of it, for anyone else | This is a copy of a Post that has not passed yet, so it cannot be published. | Es una copia de una publicación que todavía no ha pasado y no se puede publicar. |
| My Posts, over them | Only you can see them while your account is blocked. | Solo tú puedes verlas mientras tu cuenta esté bloqueada. |
| Publishing or editing while blocked | Your account is blocked, so you cannot publish or edit Posts. | Tu cuenta está bloqueada y no puedes publicar ni editar publicaciones. |
| Upvoting while blocked | Your account is blocked, so you cannot upvote. | Tu cuenta está bloqueada y no puedes votar. |
| Reporting while blocked | Your account is blocked, so you cannot report Posts. | Tu cuenta está bloqueada y no puedes denunciar publicaciones. |
| The Administrator, once an account is blocked | Blocked. Its Posts are hidden and its Upvotes do not count. You can undo it below. | Bloqueada. Sus publicaciones están ocultas y sus votos no cuentan. Puedes deshacerlo más abajo. |
| The same, once it is unblocked | Unblocked. Its Posts and its Upvotes are back. | Desbloqueada. Han vuelto sus publicaciones y sus votos. |
| The Administrator, before an account that also has the mark | That account is also the Administrator, so it cannot be blocked. | Esa cuenta también es de la Administración y no se puede bloquear. |
| The Administrator, with nothing to review | There is nothing to review. | No hay nada por revisar. |
| The daily email to the Administrator | 2 reported Posts are waiting for you. | Hay 2 publicaciones denunciadas por revisar. |
| The Administrator, before writing to an author | They will read it in My Posts. Write nothing that says who reported it. | Lo leerá en Mis publicaciones. No escribas nada que diga quién la denunció. |
| The Administrator, leaving a Post as it is | Dismiss Report. Then: Dismissed. The Post stays as it is. | Desestimar denuncia. Después: Desestimada. La publicación se queda como está. |
| The Administrator, about a Post that has changed | Its author has edited this Post since you opened the list, so nothing has been done. Look at it again. | Su autor ha editado esta publicación desde que abriste la lista, así que no se ha hecho nada. Vuelve a mirarla. |
| A Post without a link | This Post has no link. | Esta publicación no tiene enlace. |
| Adding a Post | This is your own copy. Change what you need: the Post stays as it is. | Es tu propia copia. Cambia lo que necesites: la publicación se queda como está. |
| The same, with one that has that link | You already have one with this link. | Ya tienes una con este enlace. |
| Added | Added to your Timeline. | Añadida a tu Timeline. |
| Instead of "Add", once it is there | Already in your Timeline | Ya está en tu Timeline |
| Where a copy came from | A Post in the Feed, Sat 6 Mar 2027 | Una publicación del Feed, sáb 6 mar 2027 |
| The same, once that Post is gone | The Feed, Sat 6 Mar 2027. That Post no longer exists. | El Feed, sáb 6 mar 2027. Esa publicación ya no existe. |
| Error | That didn't save. Your text is still here, try again. | No se ha guardado. Tu texto sigue aquí, prueba otra vez. |

## The rules of the Feed

One page, short, with its own words in each language, in `FeedRules` of `messages/`. The link to it, next to "Publish" and in the privacy page:

| Moment | English | Spanish |
|---|---|---|
| Its name | Rules of the Feed | Normas del Feed |
| What fits | Something that others can apply to or attend, and that has not passed yet. | Algo que otras personas puedan solicitar o a lo que puedan asistir, y que aún no haya pasado. |
| What is deleted | We delete a Post for one of these reasons, the same ones that a Report has. | Eliminamos una publicación por uno de estos motivos, los mismos que tiene una denuncia. |
| Who decides | A person, the Administrator, looks at each reported Post and decides. | Una persona, la Administración, mira cada publicación denunciada y decide. |
| If you do not agree | Write to privacy@example.com. A person reads it. | Escribe a privacy@example.com. Lo lee una persona. |

- It promises nothing that is not done: no deadline and no form.

## The landing

The first line is the 5-second read of [`vision.md`](vision.md).

| Moment | English | Spanish |
|---|---|---|
| The line of the brand | What's next, and how long you have. | Lo que viene, y cuánto te queda. |
| What it is for | Scholarships, hackathons, internships, jobs: every date in one place. | Becas, hackathons, prácticas, empleos: todas las fechas en un solo sitio. |
| Buttons | Get started, See the Feed, Sign in | Empezar, Ver el Feed, Entrar |
| On the examples | An example, with invented dates. | Un ejemplo, con fechas inventadas. |
| On the Galaxy, title | The same dates, in a Galaxy. | Las mismas fechas, en una Galaxia. |
| On the Galaxy | Each one is a Star. The closer it is to the Black Hole, the less time is left. | Cada una es una Estrella. Cuanto más cerca está del Agujero negro, menos tiempo queda. |
| The link that skips it | Skip the example Galaxy | Saltar la Galaxia de ejemplo |
| Names in the examples | City hackathon, Robotics talk, Research grant, Lab internship, Junior backend job, Student conference, Online data course, Master's in robotics | Hackathon de la ciudad, Charla de robótica, Beca de investigación, Prácticas en un laboratorio, Oferta de backend junior, Congreso de estudiantes, Curso de datos en línea, Máster en robótica |
| Your AI, title | Send your AI a screenshot. | Mándale una captura a tu IA. |
| Your AI | Connect your assistant to Techie and send it a screenshot or a link. It reads the dates and adds the Opportunity to your Timeline. | Conecta tu asistente a Techie y pásale una captura o un enlace. Lee las fechas y añade la Oportunidad a tu Timeline. |
| Your AI, limits | It can see, create and edit your Opportunities, but not delete or publish them. | Puede ver, crear y editar tus Oportunidades, pero no eliminarlas ni publicarlas. |
| Your AI, small | Tried with Claude. Works over MCP. | Probado con Claude. Funciona por MCP. |
| Your AI, the drawing | Your screenshot: Applications close on Fri 19 Mar 2027. Your message: Add it to Techie. Your Timeline. | Tu captura: El plazo cierra el vie 19 mar 2027. Tu mensaje: Añádela a Techie. Tu Timeline. |
| Feed | Found something good? Publish it, so others hear about it in time. | ¿Has encontrado algo bueno? Publícalo, para que otros se enteren a tiempo. |
| On a Post, without an account | Techie shows you what's next, and how long you have. | Techie te enseña lo que viene y cuánto te queda. |
| The image of a shared link, for a screen reader | What's next, and how long you have. The Galaxy of Techie: dates as Stars around a Black Hole. | Lo que viene, y cuánto te queda. La Galaxia de Techie: fechas como Estrellas alrededor de un Agujero negro. |
| Empty Timeline, ways out | Look at the Feed, Connect your AI | Mirar el Feed, Conectar tu IA |
| Settings | What Techie is, Go to your Timeline | Qué es Techie, Ir a tu Timeline |

## Signing in

| Moment | English | Spanish |
|---|---|---|
| Under "Continue with Google", and under the button of the code | You stay signed in on this device until you go 30 days without using Techie. | Tu sesión seguirá abierta en este dispositivo hasta que pases 30 días sin usar Techie. |

## Connecting an AI

| Moment | English | Spanish |
|---|---|---|
| Who asks | It says it is **Claude**, and it wants to use the account of **Ada**, ada@example.com. | Dice que es **Claude** y quiere usar la cuenta de **Ada**, ada@example.com. |
| What it can do | See, create and edit your Opportunities. | Ver, crear y editar tus Oportunidades. |
| What it cannot do | Delete or publish them, see your email or change your account. | Eliminarlas ni publicarlas, ver tu correo ni cambiar tu cuenta. |
| Where the access goes | The access is sent to **claude.ai**. | El acceso se envía a **claude.ai**. |
| A program on the device | Techie cannot check which program it is. Connect only if you have just started it yourself. | Techie no puede comprobar qué programa es. Conéctalo solo si acabas de abrirlo tú. |
| Signed in too long ago | To connect it, you need to have signed in within the last 10 minutes, so that nobody can do it from a session you left open. Sign in again and you will come back here. | Para conectarla tienes que haber entrado en los últimos 10 minutos, para que nadie pueda hacerlo desde una sesión que te hayas dejado abierta. Vuelve a entrar y seguirás desde aquí. |
| Buttons | Connect, Sign in again, Cancel | Conectar, Volver a entrar, Cancelar |
| In the details of an Opportunity that it added | Added by: Claude, Sat 6 Mar 2027 | La añadió: Claude, sáb 6 mar 2027 |
| The same, if it gives no name | Added by: An AI with no name, Sat 6 Mar 2027 | La añadió: Una IA sin nombre, sáb 6 mar 2027 |

- The name is what the AI says of itself, so the line begins with "It says". No logo is shown.

In Settings, the list of Connected AIs ("IA conectadas"):

| Moment | English | Spanish |
|---|---|---|
| About the names | Each AI chooses its own name, and another one can use the same. Look at where its access can be sent, and since when. If you do not recognise one, disconnect it. | Cada IA elige su nombre, y otra puede usar el mismo. Fíjate en adónde puede enviarse su acceso y desde cuándo. Si no reconoces alguna, desconéctala. |
| Each one | Its access can be sent to **claude.ai**. | Su acceso puede enviarse a **claude.ai**. |
| Button | Disconnect | Desconectar |
| Afterwards | Claude is disconnected. It can no longer use your account. | Claude está desconectada. Ya no puede usar tu cuenta. |

- The steps for each AI name its buttons as that AI writes them, in English in both languages.

## Formatting

- Sentence case everywhere. The name is **Techie** in text; the wordmark is in capitals.
- No exclamation marks and no emoji.
- Buttons are a verb and, if needed, its object: "Add", "Open website" / "Añadir", "Abrir web".
