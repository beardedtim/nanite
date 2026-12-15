# nanite

A framework for web applications that Humans use and Agents drive through events.

## Identity

**User**:
The human using nanite. A **User** may be signed in, and takes part in **Conversations** with the **Assistant**.
_Avoid_: Human, person, customer, account

**Session**:
The period during which the app knows which **User** is signed in, from **Sign in** to **Sign out** or until it expires.
_Avoid_: Login, auth, token (and never a **Conversation**)

**Sign in**:
How a **User** proves who they are to start a **Session**, on the sign-in provider's own page, coming back to the page they started on.
_Avoid_: Log in, login, authenticate

**Sign out**:
How a **User** ends their **Session**; the app forgets them even when the sign-in provider cannot be reached.
_Avoid_: Log out, logout

**Manifest**:
What the API tells the app about the signed-in **User**: their name, the **Sections** they can open, and the **Collections** Search can cover. It is loaded once each time a **User** becomes signed in, and dropped at **Sign out**. Signed-in pages wait for it.
_Avoid_: Config, bootstrap, profile

**Section**:
A part of the app that needs a **Session**, such as Notes or the **Assistant**. Its link appears in the navigation only when the loaded **Manifest** lists it.
_Avoid_: Module, app, area

**Color Scheme**:
Whether the app is drawn light or dark. It follows the **User**'s system until they choose one with the header's toggle; their choice is kept in this browser and wins over the system from then on.
_Avoid_: Theme (the theme is the whole look, in both **Color Schemes**), mode, dark mode

## Chat

**Chat**:
The ability to hold a **Conversation** with the **Assistant**, usable from any screen.
_Avoid_: Messenger, thread

**Conversation**:
An ordered series of **Messages** between the **User** and the **Assistant**, identified on its own so several can exist at once.
_Avoid_: Chat (for one instance), thread, session, history

**Archived**:
The state of a **Conversation** the **User** has put away: it can still be read, but nothing more can be added to it until it is unarchived. Archiving a **Conversation** Stops any **Reply** in progress.
_Avoid_: Closed, deleted, ended, hidden

**Assistant**:
The AI participant that answers the **User** in a **Conversation**.
_Avoid_: Bot, agent, AI, model, LLM

**Message**:
One turn in a **Conversation**, written by either the **User** or the **Assistant**, made of one or more **Parts**.
_Avoid_: Chat message, post, entry

**Refused**:
What happens to a **Message** that cannot be sent: its text is blank, its **Conversation** is **Archived**, a **Reply** is in progress, or it cannot be sent right now. A Refused **Message** is not added to the **Conversation**, and the **User** keeps their text.
_Avoid_: Rejected, blocked, invalid, dropped

**Part**:
One piece of a **Message**, of a single kind such as text; a **Message** can hold several **Parts** of different kinds.
_Avoid_: Block, chunk, segment, content

**Thinking**:
What the **Assistant** reasons before, or between, what it says, kept as **Parts** of its own kind. The **User** sees it apart from the **Reply**'s text: **Thinking** **Parts** next to each other form one group that opens while the **Assistant** is still at it and closes once it moves on, and the **User** can open or close it.
_Avoid_: Reasoning (that is the model's word for it), thoughts, chain of thought

**Reply**:
The **Assistant**'s **Message** while it is being produced, from the moment it is requested until it finishes, is **Stopped** or fails. A **Reply** in progress is first **Waiting**, then **Streaming**.
_Avoid_: Response, completion, generation, answer

**Reply request**:
What the app sends the **Assistant** to ask for a **Reply**: the **Conversation**, the **User**'s new **Message**, and the **Message** before it as the User saw it. The **Assistant** keeps the rest of the **Conversation** itself.
_Avoid_: Prompt, payload, context

**Waiting**:
The first phase of a **Reply** in progress: the app has asked the **Assistant** for it, and the **Assistant** has not started yet. A **Reply** can be **Stopped** or fail while Waiting, without ever Streaming.
_Avoid_: Pending, queued, connecting

**Streaming**:
The second phase of a **Reply** in progress: the **Assistant** has started, and the **Reply** fills in as its **Parts** arrive.
_Avoid_: Generating

**Tool**:
A capability the **Assistant** has and runs on its own side, such as searching the web; the app only sees that it was used.
_Avoid_: Function, command, skill

**Tool Call**:
A **Part** of the **Assistant**'s **Message** recording one use of a **Tool**, from when it starts to its result.
_Avoid_: Function call, invocation

**Lookup**:
The kind of **Tool Call** in which the **Assistant** searches or reads the library through **Soren**. It arrives whole, once its **Tool** has returned, with one line the **Assistant** service writes to say what it did (`Searched “grace” in Writings: 214 matches`), whether it failed, and the **Passages** it returned. The **User** sees **Lookups** next to each other as one group in the Transcript, which opens while the **Assistant** is still looking and closes once it moves on, as **Thinking** does.
_Avoid_: Search (that is the **User**'s), tool result, retrieval

**Citation**:
A link in a **Reply**, written `[<place>](passage:<id>)`, to a **Passage** a **Lookup** in the same **Conversation** returned. It is live only for a **Passage** a **Lookup** returned, in a **Collection** the app's Search lists. Activating it opens the **Passage** in the **Workspace**: in the **Launch**'s Search when the **Workspace** shows one, and otherwise on its own, when closing it closes the **Workspace**. Any other `passage:` link shows as plain text, so the **Assistant** cannot make one up, and none is offered that could not open.
_Avoid_: Reference, source link, footnote

**Feature Call**:
A **Part** of the **Assistant**'s **Message** asking the app to bring one of its features into the **Workspace** with given inputs, such as opening Search with a suggested query. It has a **name** of the form `<namespace>:<verb>`, such as `search:start`, where the namespace names the feature and the verb what it should do, and **args**, a JSON object the named call defines.
_Avoid_: Client tool, action, command, intent

**Launch**:
A **Feature Call** that only brings a feature into the **Workspace**; nothing goes back to the **Assistant**. Search's Launch, `search:start`, carries a query and may name **Collections**, each with its **Filters**; with none it covers every **Collection**.
_Avoid_: Open, fire-and-forget, trigger

**Workspace**:
The area beside a **Chat**, or a tab beside it on a narrow screen, where **Feature Calls** bring features in for the **User** to work with, and **Citations** open their **Passages**. On a narrow screen its tab says what it shows: Search, or the place of a **Passage** shown on its own.
_Avoid_: Canvas, panel, sidebar

**Stopped**:
How a **Reply** ends when the **User** cuts it short, directly or by Archiving its **Conversation**; whatever it said so far is kept.
_Avoid_: Cancelled, aborted, interrupted

## Search

**Search**:
Finding **Passages** by words in one or more **Collections**, each with its own **Filters**, on its own page or brought into the **Workspace** by a **Feature Call**. A new Search covers every Collection.
_Avoid_: Query (for the feature); a lookup (a **Lookup** is the **Assistant**'s, not the **User**'s Search)

**Passage**:
One excerpt of a writing, a Bible passage or a footnote in a **Collection**, with its title, a short summary, its details (who it is by, its work, era and **Traditions**, each shown only when known) and its full text. It is found by its Collection and its ID there, which stays the same while the Passage is unchanged.
_Avoid_: Document, result, hit, record

**Collection**:
A body of **Passages** the **User** can search, such as the Christian Classics Ethereal Library or the Bible, with its label, a description and the **Filters** it offers. The **Manifest** lists them; the app draws whatever it lists. Each of **Soren**'s sources is one Collection.
_Avoid_: Source (in the app), type, corpus, backend

**Filter**:
A limit on one **Collection** in a **Search**, of one of three kinds: a choice (one author, one era, one **Tradition**), a number range (years from and to) or free text. A choice offers the values that have matches, each with how many; a choice with no values is hidden. A choice applies at once; a range or text applies on Enter or Apply.
_Avoid_: Facet (in UI copy), refinement

**Tradition**:
The religious tradition an author belongs to, as **Soren** names it (Early church, Protestant, Jewish…), with an optional family (Protestant (Anglican)). An author may have more than one.
_Avoid_: Sect, denomination

**Soren**:
The separate theology service, in its own repo, that holds the corpus and its **Search**. nanite reaches it from two services: the API, over HTTP, for **Search**, and the **Assistant** service, over MCP, for the **Assistant**'s **Lookups**.
_Avoid_: Corpus service, search backend, search engine
