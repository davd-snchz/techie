# Techie

Techie keeps track of the things a person could apply to or attend, and shows how much time is left for each one.

## Language

**Opportunity**:
Something a person may want to apply to or attend, such as a scholarship, a hackathon or a job offer. It has an **Application Window**, an **Event**, or both.
_Avoid_: Entry, item, task

**Category**:
The subject of an **Opportunity**, chosen from a fixed list, such as scholarship, hackathon or meetup. It says nothing about which dates the **Opportunity** has.
_Avoid_: Tag, type, kind

**Application Window**:
The period in which a person can apply to an **Opportunity**. It always has a closing date, and may have an opening date. In Spanish: "plazo".
_Avoid_: Request, submission

**Event**:
The period in which the **Opportunity** itself takes place, from its start to its end.
_Avoid_: Using "event" for the whole **Opportunity**

**Status**:
Where a person stands with an **Opportunity**: pending, applied or discarded. A discarded **Opportunity** leaves the **Timeline** and the **Galaxy**, and never enters the **Black Hole**.
_Avoid_: State, stage

**Next Date**:
The date an **Opportunity** is placed and counted by. While pending, it is the closest one still ahead in its **Application Window**, if it has one, even if its **Event** comes sooner. Once applied, it is the closest one still ahead in its **Event**, if it has one, even while the **Application Window** is still open. With only one of the two, it is always a date of that one.
_Avoid_: Deadline

**Urgent**:
Said of a closing date a week or less away, in a pending **Opportunity**. An opening or an **Event** is never urgent, however close. A **Post** counts as pending, unless the person's own copy is applied or discarded.
_Avoid_: Using "urgent" for anything that is only near

**Passed**:
Said of a date once its moment is over, and of an **Opportunity** once nothing in it is left ahead for the person, given its **Status**. A pending one has passed when its **Application Window** closes, even if its **Event** is still to come. A **Post** passes as a pending **Opportunity** does, and then leaves the **Feed**.
_Avoid_: Expired, finished, archived

**Timeline**:
A person's own **Opportunities**, shown as a line with branches in order of time.
_Avoid_: Calendar, list

**Galaxy**:
The same **Opportunities** as the **Timeline**, shown as **Stars** around the **Black Hole**.

**Star**:
One date of an **Opportunity** in the **Galaxy**. The closer it is to the **Black Hole**, the less time is left. A thread joins the **Stars** of one **Opportunity**.
_Avoid_: Point, node

**Arm**:
One of the four golden curves of the **Galaxy**. Each holds a fixed group of **Categories**: study (scholarship, course), work (internship, job), compete (hackathon, other) and meet (conference or talk, meetup). All the **Stars** of an **Opportunity** are on the same one.
_Avoid_: Branch, line, spiral

**Black Hole**:
The centre of the **Galaxy**, which stands for now. It holds the **Opportunities** that have passed.

**Feed**:
The shared list where people publish **Opportunities** from their own **Timelines** for others to add to theirs.
_Avoid_: Wall, board

**Post**:
A copy of an **Opportunity** that a person has published in the **Feed**. Adding it to a **Timeline** makes another copy, so later changes to one never reach the others.
_Avoid_: Publication, share

**Upvote**:
A person's mark that a **Post** is worth seeing. Each person gives at most one per **Post**, never to their own, and can take it back. The **Feed** can be ordered by age or by **Upvotes**.
_Avoid_: Like, rating

**Report**:
What a person sends to the **Administrator** when a **Post** should not be in the **Feed**. It never hides the **Post** by itself.
_Avoid_: Flag, complaint

**Notice**:
What tells a person that the **Administrator** has deleted a **Post** of theirs, with the reason, or has blocked their account. It is at the top of their **Posts** until they close it, and never says that there was a **Report**.
_Avoid_: Notification, message, warning

**Public Name**:
The unique name a person chooses when creating their account, shown on their **Posts**. It is never taken from their email address or their Google account.
_Avoid_: Username, nickname, handle

**Connected AI**:
An AI that a person has given access to their **Opportunities**. It can see, create and edit them, but never delete or publish them.
_Avoid_: Client, integration, agent

**Administrator**:
The person who looks after the **Feed**: they can delete any **Post** and block an account. A blocked account cannot publish, edit its **Posts**, upvote or report, but keeps its **Timeline**, and can still add **Posts** and delete its own. While it is blocked, its **Posts** are hidden and its **Upvotes** do not count.
_Avoid_: Moderator, owner
