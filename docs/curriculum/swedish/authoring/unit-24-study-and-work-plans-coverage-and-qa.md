# Unit 24 coverage and QA

Unit 24 retains the 114-minute estimate. Both exit routes contain two application opener responses followed by three stations with 3, 3 and 2 responses. No answer to an inquiry includes the hidden meeting facts. A correct inquiry is acknowledged before the reply, and acknowledged reply reading precedes confirmation. Explicitly wrong time/room and one-field inquiries preserve unrelated evidence. The active role and source facts remain fixed. The two open writing models use unrelated facts and carry no correctness judgment.

## Response fixtures

~~~json
{"exercise":"ex.study-and-work-plans.requirement-reading","raw":"a","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.course-intention","raw":"Jag ska söka till kursen vid stationen.","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.course-experience-rule","raw":"Kursen kräver erfarenhet från ett kontor.","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.skills-relevance","raw":"b","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.work-history-recall","raw":"Jag kontrollerade rapporten förra året.","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.reflexive-recall","raw":"Jag lär mig att kontrollera rapporter.","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.courses-feasible","raw":"b","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.course-recommendation","raw":"Jag föreslår kursen vid stationen. Den börjar klockan sju.","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.relative-recall","raw":"Jag vill gå en kurs som inte slutar sent.","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.plan-source","raw":"b","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.plan-and-schedule","raw":"Jag ska söka till kursen vid parken.\nKursen börjar på fredag.","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.expect-recall","raw":"Jag kommer att behöva arbeta hemma i morgon.","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.interview-relevance","raw":"b","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.interview-qualification","raw":"Jag skrev en rapport på kontoret i måndags.","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.interview-inquiry","raw":"Vet du om jag kan delta på fredag?","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.interview-reply","raw":"b","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.deadline-source","raw":"b","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.send-the-update","raw":"Jag ska fylla i ansökan.\nSista dagen är den första maj.","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-primary-deadline","raw":"b","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-primary-opener-action","raw":"Jag ska fylla i ansökan.\nSista dagen är den andra maj.","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-primary-selection","raw":"a","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-primary-requirement","raw":"a","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-primary-preference","raw":"Jag väljer kurs A eftersom den börjar efter klockan fyra.\nJag ska söka till kurs A.","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-primary-experience","raw":"Jag kontrollerade en rapport i butik förra året.","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-primary-inquiry","raw":"När och var ses vi före kursen?","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-primary-reply","raw":"a","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-primary-confirm","raw":"Jag ska skicka ansökan.\nVi ses i rum 2 kl. 17.10.","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-primary-grammar","raw":"Vet du när mötet börjar?","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-parallel-deadline","raw":"b","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-parallel-opener-action","raw":"Jag ska fylla i ansökan.\nSista dagen är den tredje juni.","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-parallel-selection","raw":"a","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-parallel-requirement","raw":"a","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-parallel-preference","raw":"Jag väljer kurs C eftersom den börjar efter halv fyra.\nJag ska söka till kurs C.","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-parallel-experience","raw":"Jag skrev en rapport på ett kontor förra året.","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-parallel-inquiry","raw":"När och var ses vi före kursen?","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-parallel-reply","raw":"a","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-parallel-confirm","raw":"Jag ska skicka ansökan.\nVi ses i rum 4 kl. 16.05.","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-parallel-grammar","raw":"Vet du när filmen börjar?","classification":"accepted","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-primary-selection","raw":"b","classification":"conflict","dimensions":{"Feasibility":"difficulty"}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-primary-inquiry","raw":"När ses vi?","classification":"conflict","dimensions":{"Time question":"demonstrated","Place question":"difficulty"}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-primary-reply","raw":"b","classification":"conflict","dimensions":{"Place":"demonstrated","Time":"difficulty"}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-primary-confirm","raw":"Jag ska skicka ansökan.\nVi ses i rum 2 kl. 15.45.","classification":"conflict","dimensions":{"Action":"demonstrated","Place":"demonstrated","Time":"difficulty"}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-primary-grammar","raw":null,"classification":"not_sure","dimensions":{}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-parallel-selection","raw":"b","classification":"conflict","dimensions":{"Feasibility":"difficulty"}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-parallel-inquiry","raw":"När ses vi?","classification":"conflict","dimensions":{"Time question":"demonstrated","Place question":"difficulty"}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-parallel-reply","raw":"b","classification":"conflict","dimensions":{"Place":"demonstrated","Time":"difficulty"}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-parallel-confirm","raw":"Jag ska skicka ansökan.\nVi ses i rum 4 kl. 15.15.","classification":"conflict","dimensions":{"Action":"demonstrated","Place":"demonstrated","Time":"difficulty"}}
~~~
~~~json
{"exercise":"ex.study-and-work-plans.exit-parallel-grammar","raw":null,"classification":"not_sure","dimensions":{}}
~~~
