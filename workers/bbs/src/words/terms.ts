// follows: simple, proof
// The terms of use and the rules of the board. The French version is given first to a visitor from Québec, and it applies when the two differ.
// A sentence that says what the code does has its proof, as in privacy.ts.
import { both, fact, link, list, part, text, type Paper } from './say';

export const TERMS: Paper = {
  title: both('Conditions d’utilisation et règles du babillard', 'Terms of use and rules of the board'),
  dated: '2026-12-25',
  parts: [
    part('agreement', both('À quoi vous engagez-vous ?', 'What do you agree to?'),
      text(
        both('{board} est un babillard gratuit exploité par {operator}, au Québec.', '{board} is a free message board run by {operator}, in Québec.'),
        both('Vous acceptez ces conditions quand vous vous inscrivez.', 'You accept these terms when you join.'),
        both('Une personne qui lit sans compte respecte aussi les règles qui la concernent.', 'A person who reads without an account also follows the rules that apply to them.'),
      )),

    part('join', both('Qui peut s’inscrire ?', 'Who may join?'),
      text(
        both('Toute personne de 16 ans ou plus qui a une adresse courriel peut s’inscrire.', 'Anybody who is 16 or older and has an email address may join.'),
        both('Votre compte est personnel et vous gardez pour vous les liens de connexion que vous recevez.',
          'Your account is personal, and you keep the sign-in links you receive to yourself.'),
        fact('terms-no-password', 'sign: an account has a sealed address and no password',
          'Le babillard n’a pas de mot de passe et personne ne vous en demandera un.', 'The board has no password, and nobody will ask you for one.'),
        both('L’exploitant suspend le compte d’une personne qui semble avoir moins de 16 ans, vérifie la situation et supprime le compte si c’est le cas.',
          'The operator suspends the account of a person who seems to be under 16, checks the facts, and deletes the account if this is the case.'),
      )),

    part('allowed', both('Que pouvez-vous publier ?', 'What may you post?'),
      text(
        both('Vous pouvez discuter, poser des questions, raconter, montrer ce que vous faites et contredire quelqu’un avec respect.',
          'You may discuss, ask questions, tell stories, show what you make, and disagree with somebody respectfully.'),
        both('Votre texte vous appartient.', 'Your words belong to you.'),
        both('Vous nous permettez de le conserver, de le copier et de le montrer pour faire fonctionner le babillard.',
          'You allow us to store, copy and show them so that the board can work.'),
        both('Cette permission prend fin quand vous supprimez le texte.', 'This permission ends when you delete them.'),
        both('Elle continue pour ce que la politique de confidentialité dit de conserver.', 'It continues for what the privacy policy says we keep.'),
      )),

    part('forbidden', both('Que devez-vous éviter ?', 'What must you not post or do?'),
      text(both('Ces règles valent pour les publications, les messages privés, le clavardage, les fichiers, les noms et les profils.',
        'These rules apply to posts, private messages, chat, files, names and profiles.')),
      list(
        both('Les menaces, le harcèlement et les propos haineux', 'Threats, harassment and hate'),
        both('Tout contenu sexuel et toute image qui exploite un enfant', 'Any sexual content, and any picture that exploits a child'),
        both('Les renseignements privés d’une autre personne sans son accord', 'Private information about another person without their consent'),
        both('Le travail d’une autre personne sans le droit de le partager', 'Somebody else’s work without the right to share it'),
        both('Les pourriels, les publicités et les envois répétés', 'Spam, advertising and repeated messages'),
        both('Un nom ou un profil qui vous fait passer pour quelqu’un d’autre', 'A name or a profile that makes you pass for somebody else'),
        both('Un programme nuisible, un lien trompeur et toute tentative de percer le babillard', 'A harmful program, a deceptive link, and any attempt to break into the board'),
        both('Tout ce que la loi interdit', 'Anything that the law forbids'),
      )),

    part('files', both('Que faut-il savoir des liens et des fichiers ?', 'What should you know about links and files?'),
      text(
        fact('terms-file-types', 'files: the ten types, decided from the first bytes',
          'Le babillard accepte les fichiers PNG, JPEG, GIF, WebP, TXT, PDF, ZIP, MP3, WAV et MP4.', 'The board accepts PNG, JPEG, GIF, WebP, TXT, PDF, ZIP, MP3, WAV and MP4 files.'),
        fact('terms-file-sizes', 'files: 25 MB a file, 100 MB a person',
          'Un fichier pèse au plus 25 Mo et chaque membre dispose de 100 Mo.', 'A file is 25 MB at most, and each member has 100 MB.'),
        fact('terms-no-virus-check', 'files: no step of an upload looks for a virus',
          'Les fichiers ne sont pas vérifiés contre les virus.', 'Files are not checked for viruses.'),
        both('Ouvrez un fichier seulement si vous faites confiance à la personne qui l’envoie.', 'Open a file only if you trust the person who sent it.'),
        both('Un lien vous mène sur un site que nous ne contrôlons pas.', 'A link takes you to a site that we do not control.'),
      )),

    part('open', both('Qui lit ce que vous écrivez ?', 'Who reads what you write?'),
      text(
        fact('terms-open', 'public: an open conference is a public page',
          'Une conférence ouverte peut être lue par tout le monde, y compris les moteurs de recherche et les IA.', 'An open conference can be read by anybody, including search engines and AI.'),
        fact('terms-members-files', 'files: a download asks for a member',
          'Les images et les fichiers sont réservés aux membres.', 'Pictures and files are for members.'),
        fact('terms-private', 'mail: the text is stored with no key of the reader',
          'Les messages privés ne sont pas chiffrés de bout en bout.', 'Private messages are not encrypted from end to end.'),
        both('La politique de confidentialité dit qui peut en ouvrir un et dans quel cas.', 'The privacy policy says who can open one and when.'),
      )),

    part('operator', both('Que peut faire l’exploitant ?', 'What may the operator do?'),
      text(
        both('L’exploitant peut agir quand une règle est enfreinte, quand la loi le demande ou quand le babillard est en danger.',
          'The operator may act when a rule is broken, when the law requires it, or when the board is in danger.'),
        both('Sa décision est proportionnée à la faute.', 'The action is chosen to fit the fault.'),
      ),
      list(
        both('Refuser ou retirer une publication ou un fichier', 'Refuse or remove a post or a file'),
        both('Retirer un message privé, une ligne de clavardage ou le texte d’un profil', 'Remove a private message, a chat line or the text of a profile'),
        both('Suspendre un compte, avec ou sans date de fin', 'Suspend an account, with or without an end date'),
        fact('terms-erase-suspended', 'ops: the account of a suspended member ends', 'Supprimer le compte d’une personne suspendue', 'Delete the account of a suspended person'),
        both('Exclure une personne du babillard', 'Bar a person from the board'),
        both('Fermer les inscriptions, une conférence ou un salon', 'Close sign-ups, a conference or a chat room'),
      ),
      text(
        fact('terms-folded', 'ops: three reports by three members of more than a week fold an item',
          'Un élément signalé par trois membres inscrits depuis plus d’une semaine est replié jusqu’à la décision de l’exploitant.',
          'An item reported by three members who joined more than a week ago is folded until the operator decides.'),
        fact('terms-never-folded', 'ops: a private message and a profile never fold',
          'Un message privé et un profil ne se replient jamais.', 'A private message and a profile never fold.'),
        fact('terms-logged', 'ops: each act of the operator writes a line with its reason',
          'Chaque décision est inscrite dans un journal avec sa raison.', 'Each decision is written in a log with its reason.'),
      )),

    part('answer', both('Comment répondre à une décision ?', 'How do you answer a decision?'),
      text(
        both('Vous recevez la raison de la décision à moins que la loi nous interdise de vous la donner.', 'You receive the reason for the decision, unless the law forbids us to give it.'),
        both('Écrivez-nous à la page de contact avec votre nom de membre et votre version des faits.', 'Write to us on the contact page with your member name and your side of the story.'),
        both('Une personne relit la décision et vous répond.', 'A person reviews the decision and answers you.'),
        fact('terms-thirty', 'conf: the text of a removed post leaves after 30 days',
          'Le texte d’une publication retirée s’efface après 30 jours et ne peut plus revenir.', 'The text of a removed post is erased after 30 days and cannot come back.'),
        fact('terms-suspended', 'sign: a suspended person keeps the export and the deletion',
          'Une personne suspendue peut encore télécharger une copie de son compte et le supprimer.', 'A suspended person can still download a copy of their account and delete it.'),
      )),

    part('copyright', both('Que faire si votre œuvre est publiée sans votre accord ?', 'What if your work is posted without your consent?'),
      text(
        both('Envoyez-nous un avis à la page de contact.', 'Send us a notice on the contact page.'),
        both('L’avis donne votre nom, vos coordonnées, l’œuvre, votre droit sur elle, l’adresse où elle se trouve, ce que vous reprochez et la date.',
          'The notice gives your name, how to reach you, the work, your right in it, the address where it is, what you object to, and the date.'),
        both('Nous transmettons l’avis à la personne qui a publié et nous vous le confirmons.', 'We forward the notice to the person who posted, and we confirm it to you.'),
        both('Nous gardons votre avis et le numéro de membre de cette personne pendant six mois.', 'We keep your notice and the member number of that person for six months.'),
        both('Ce délai passe à un an si vous allez en cour et que vous nous en avisez.', 'This becomes one year if you go to court and tell us so.'),
        both('L’exploitant peut aussi retirer l’œuvre.', 'The operator may also remove the work.'),
      )),

    part('leaving', both('Comment partir ?', 'How do you leave?'),
      text(
        fact('terms-leave', 'leave: a member deletes their own account',
          'Vous pouvez supprimer votre compte vous-même en tout temps.', 'You can delete your account yourself at any time.'),
        both('La politique de confidentialité dit ce qui s’efface et ce qui reste.', 'The privacy policy says what is erased and what stays.'),
      )),

    part('guarantee', both('Que garantissons-nous ?', 'What do we guarantee?'),
      text(
        both('Le babillard est offert gratuitement et tel quel.', 'The board is offered free of charge and as it is.'),
        both('Il peut s’arrêter, changer ou perdre un message.', 'It may stop, change or lose a message.'),
        both('Gardez votre propre copie de ce qui compte pour vous.', 'Keep your own copy of what matters to you.'),
        both('Chaque membre est responsable de ce qu’il écrit.', 'Each member is responsible for what they write.'),
        both('Nous ne sommes pas responsables d’une perte causée par le babillard ou par un membre, dans la limite de ce que la loi permet.',
          'We are not responsible for a loss caused by the board or by a member, as far as the law allows.'),
        both('Rien ici ne réduit un droit que la loi vous donne.', 'Nothing here reduces a right that the law gives you.'),
      )),

    part('law', both('Quelle loi s’applique ?', 'Which law applies?'),
      text(
        both('Les lois du Québec et les lois du Canada qui y sont en vigueur s’appliquent à ces conditions.', 'The laws of Québec, and the laws of Canada in force there, apply to these terms.'),
        both('Un désaccord se règle devant les tribunaux du Québec à moins que la loi de votre lieu de résidence vous en donne un autre.',
          'A dispute goes to the courts of Québec, unless the law of the place where you live gives you another court.'),
        both('La version française s’applique si les deux versions diffèrent.', 'The French version applies if the two versions differ.'),
      )),

    part('changes', both('Comment ces conditions changent-elles ?', 'How do these terms change?'),
      text(
        both('Nous annonçons un changement sur le babillard au moins 30 jours avant qu’il s’applique.', 'We announce a change on the board at least 30 days before it applies.'),
        both('Vous pouvez supprimer votre compte si le changement ne vous convient pas.', 'You can delete your account if you do not agree with the change.'),
      )),

    part('contact', both('Comment nous joindre ?', 'How do you reach us?'),
      text(both('Écrivez-nous à la page de contact, que vous ayez un compte ou non.', 'Write to us on the contact page, with an account or without one.')),
      link(both('Page de contact', 'Contact page'), '{contact}')),
  ],
};
