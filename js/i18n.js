// Interface texts. French is the reference; English and Arabic follow the
// same keys. "one|other" marks a plural pair chosen from the {n} variable.

import { kv } from './store.js';

const fr = {
  'a.back': 'Retour', 'a.cancel': 'Annuler', 'a.clear': 'Effacer', 'a.close': 'Fermer', 'a.copyLink': 'Copier le lien',
  'a.delete': 'Supprimer', 'a.details': 'Voir la fiche', 'a.edit': 'Modifier', 'a.fav': 'Ajouter aux favoris',
  'a.unfav': 'Retirer des favoris', 'a.loading': 'Chargement', 'a.more': "Plus d'options", 'a.ok': 'OK', 'a.retry': 'Réessayer',
  'a.save': 'Enregistrer', 'a.seeAll': 'Tout voir', 'a.watch': 'Regarder',

  'tab.home': 'Accueil', 'tab.live': 'Direct', 'tab.vod': 'Films', 'tab.series': 'Séries', 'tab.search': 'Recherche',
  'kind.live': 'Chaîne', 'kind.vod': 'Film', 'kind.series': 'Série',

  'cat.all': 'Toutes les catégories', 'cat.everything': 'Tout', 'cat.favs': 'Favoris', 'cat.filter': 'Filtrer les catégories', 'cat.other': 'Autres',
  'count.live': '{n} chaîne|{n} chaînes', 'count.vod': '{n} film|{n} films', 'count.series': '{n} série|{n} séries',

  'welcome.lead': 'Toutes vos chaînes, vos films et vos séries dans une seule app. Ajoutez votre abonnement ou vos propres liens.',
  'welcome.demo': 'Essayer la démo',
  'welcome.p1': 'Compte Xtream Codes : serveur, identifiant et mot de passe',
  'welcome.p2': 'Playlists M3U par lien ou par fichier, et chaînes ajoutées une à une',
  'welcome.p3': 'Vos identifiants restent sur cet appareil',
  'legal.short': "Flux TV est un lecteur : l'app ne fournit aucune chaîne. Ajoutez uniquement des contenus auxquels vous avez légalement accès.",
  'legal.long': "Flux TV est un lecteur multimédia. L'app ne contient ni ne fournit aucun contenu ; vous êtes responsable des sources que vous ajoutez. Vos sources, vos identifiants et vos favoris sont enregistrés uniquement sur cet appareil.",

  'hero.resume': 'Reprendre le direct', 'hero.favorite': 'Favori', 'hero.discover': 'À découvrir', 'hero.film': 'Film', 'hero.series': 'Série',
  'home.continue': 'Reprendre la lecture', 'home.favs': 'Chaînes favorites', 'home.mylist': 'Ma liste', 'home.recent': 'Vues récemment',
  'home.films': 'Derniers films', 'home.series': 'Séries',

  'live.view': "Changer d'affichage",
  'sort.title': 'Trier', 'sort.default': 'Ordre du fournisseur', 'sort.recent': 'Ajouts récents', 'sort.az': 'De A à Z', 'sort.rating': 'Mieux notés',
  'empty.fav.title': 'Aucun favori', 'empty.fav.text': "Touchez l'étoile d'une chaîne, d'un film ou d'une série pour le retrouver ici.",
  'empty.kind.title': 'Rien à afficher', 'empty.kind.text': 'Cette catégorie est vide.',

  'search.placeholder': 'Chaînes, films, séries', 'search.recent': 'Récents', 'search.hint.title': 'Rechercher',
  'search.hint.text': "Tapez le nom d'une chaîne, d'un film ou d'une série.", 'search.none.title': 'Aucun résultat',
  'search.none.text': 'Rien ne correspond à « {q} ».', 'search.more': 'Afficher les {n} chaînes',

  'src.add': 'Ajouter une source',
  'src.xtream': 'Compte Xtream Codes', 'src.xtream.desc': 'Serveur, identifiant et mot de passe de votre abonnement',
  'src.m3u': 'Lien M3U', 'src.m3u.desc': "Adresse d'une playlist .m3u ou .m3u8",
  'src.file': 'Fichier M3U', 'src.file.desc': "Importer une playlist depuis l'app Fichiers",
  'src.channel': 'Chaîne par lien', 'src.channel.desc': 'Ajouter une chaîne avec son lien direct',
  'src.demo': 'Démonstration', 'src.demo.desc': "Quelques flux de test gratuits pour essayer l'app",
  'src.added': 'Source ajoutée : {what}', 'src.added.channel': 'Chaîne enregistrée dans Mes chaînes',
  'src.emptyContent': 'Vide', 'src.disabled': 'Masquée',
  'src.type.xtream': 'Compte Xtream Codes', 'src.type.m3u': 'Playlist M3U par lien', 'src.type.file': 'Playlist M3U importée',
  'src.type.custom': 'Chaînes ajoutées à la main', 'src.type.free': 'Bouquet gratuit et légal, mis à jour chaque jour', 'src.type.demo': 'Flux de démonstration',
  'src.address': 'Serveur', 'src.content': 'Contenu', 'src.updated': 'Mise à jour', 'src.expires': "Abonnement jusqu'au", 'src.connections': 'Connexions simultanées',
  'src.refresh': 'Actualiser maintenant', 'src.refreshed': 'À jour : {what}', 'src.rename': 'Renommer', 'src.enabled': 'Afficher cette source',
  'src.delete': 'Supprimer la source', 'src.delete.title': 'Supprimer cette source ?', 'src.delete.text': "« {name} » et ses favoris seront retirés de l'app.",
  'src.reloadFailed': 'Impossible de recharger « {name} »',
  'free.pack.world': 'Chaînes gratuites du monde', 'free.pack.ma': 'Maroc (officielles)', 'free.pack.plutoFr': 'Pluto TV France', 'free.pack.rakutenFr': 'Rakuten TV France', 'free.pack.plutoUk': 'Pluto TV UK', 'free.pack.samsungUk': 'Samsung TV Plus UK', 'free.pack.plutoUs': 'Pluto TV USA', 'free.pack.samsungUs': 'Samsung TV Plus USA', 'free.pack.plutoEs': 'Pluto TV España', 'free.pack.plutoIt': 'Pluto TV Italia', 'source.free': 'Chaînes gratuites', 'src.free': 'Chaînes gratuites du monde', 'src.free.desc': 'Plus de 2 000 chaînes en direct offertes par leurs diffuseurs, Pluto TV, Samsung TV Plus et Rakuten TV', 'welcome.free': 'Ajouter les chaînes gratuites', 'free.adding': 'Ajout des chaînes gratuites…', 'free.failed': "Les chaînes gratuites n'ont pas pu être chargées. Réessayez depuis Ajouter une source.", 'source.mine': 'Mes chaînes', 'source.demo': 'Démonstration', 'source.untitled': 'Source sans nom', 'source.file': 'Playlist importée',

  'f.name': 'Nom', 'f.name.ph': 'Ex. Mon abonnement', 'f.optional': 'Facultatif',
  'f.server': 'Adresse du serveur', 'f.username': 'Identifiant', 'f.username.ph': "Nom d'utilisateur", 'f.password': 'Mot de passe',
  'f.showPassword': 'Afficher le mot de passe', 'f.connect': 'Se connecter',
  'f.privacy': 'Vos identifiants sont enregistrés uniquement sur cet appareil.',
  'f.linkDetected': 'Lien reconnu : champs remplis',
  'f.m3uUrl': 'Lien de la playlist', 'f.addPlaylist': 'Ajouter la playlist',
  'f.channelName': 'Nom de la chaîne', 'f.channelName.ph': 'Ex. Ma chaîne', 'f.streamUrl': 'Lien du flux', 'f.logo': 'Lien du logo',
  'f.group': 'Catégorie', 'f.group.ph': 'Ex. Sport', 'f.addChannel': 'Ajouter la chaîne',
  'f.httpsTip': "Préférez un lien https:// en .m3u8 : c'est le format lu directement dans l'app.",

  'p.connecting': 'Connexion…', 'p.connected': 'Connecté, chargement…', 'p.live': 'Chargement des chaînes…', 'p.vod': 'Chargement des films…',
  'p.series': 'Chargement des séries…', 'p.download': 'Téléchargement…', 'p.bytes': 'Téléchargement… {size}', 'p.parsing': 'Lecture de la playlist…',
  'p.saving': 'Enregistrement…', 'p.reading': 'Lecture du fichier…',

  'e.generic.title': "Ça n'a pas fonctionné", 'e.generic.text': "Une erreur inattendue s'est produite. Réessayez.",
  'e.input.title': 'Champs à compléter', 'e.input.xtream': "Indiquez l'adresse du serveur, l'identifiant et le mot de passe.",
  'e.input.url': 'Indiquez un lien complet commençant par http:// ou https://.', 'e.input.channel': 'Indiquez un nom et un lien de flux complet.',
  'e.auth.title': 'Identifiants refusés', 'e.auth.text': "Le serveur n'accepte pas cet identifiant ou ce mot de passe. Vérifiez les majuscules et les espaces.",
  'e.account.title': 'Compte inactif ({status})', 'e.account.expired': 'Cet abonnement est arrivé à expiration. Contactez votre fournisseur.',
  'e.account.text': "Ce compte n'est pas actif. Contactez votre fournisseur.",
  'e.insecure.title': 'Adresse http:// bloquée',
  'e.insecure.text': "Ce serveur n'est joignable qu'en http:// (non sécurisé). Une app web installée ne peut pas l'interroger directement : c'est une règle de sécurité du navigateur.",
  'e.blocked.title': 'Serveur injoignable',
  'e.blocked.text': "Le serveur ne répond pas, ou il refuse les demandes venant d'une app web. Vérifiez l'adresse et votre connexion.",
  'e.timeout.title': 'Délai dépassé', 'e.timeout.text': 'Le serveur met trop de temps à répondre. Réessayez dans un instant.',
  'e.http.title': 'Erreur du serveur ({status})', 'e.http.404': "Ce lien n'existe pas ou n'existe plus.", 'e.http.403': "Le serveur refuse l'accès à ce lien.",
  'e.http.text': 'Le serveur a répondu par une erreur. Réessayez plus tard.',
  'e.parse.title': 'Playlist illisible', 'e.parse.text': 'Ce lien ne renvoie pas une playlist M3U.',
  'e.parse.xtream.title': 'Serveur non reconnu', 'e.parse.xtream': "Cette adresse ne répond pas comme un serveur Xtream Codes. Vérifiez l'adresse et le port.",
  'e.empty.title': 'Playlist vide', 'e.empty.text': "Aucune chaîne n'a été trouvée dans cette source.",
  'e.file.big': 'Fichier trop volumineux (200 Mo maximum).',
  'e.tips.lead': 'Que faire ?', 'e.tips.https': 'Demandez à votre fournisseur une adresse en https://, puis réessayez.',
  'e.tips.manual': 'Téléchargez la playlist, puis importez le fichier :', 'time.now': "à l'instant", 'e.tips.download': 'Télécharger', 'e.tips.import': 'Importer le fichier',

  'detail.play': 'Lire', 'detail.resume': 'Reprendre à {time}', 'detail.tryHere': 'Essayer quand même ici',
  'detail.format': "Le format {ext} n'est pas lu par Safari. {name} le lit sans problème.", 'detail.minutes': '{n} min',
  'detail.genre': 'Genre', 'detail.cast': 'Avec', 'detail.director': 'Réalisation',
  'series.episodes': 'Épisodes', 'series.episodeN': 'Épisode {n}', 'series.episodesN': '{n} épisode|{n} épisodes',
  'series.seasons': '{n} saison|{n} saisons', 'series.season': 'Saison {n}', 'series.resume': 'Reprendre {code}', 'series.start': 'Lire {code}',
  'series.failed': 'Impossible de charger les épisodes.', 'series.none': 'Aucun épisode disponible.',

  'player.live': 'Direct', 'player.play': 'Lecture', 'player.pause': 'Pause', 'player.prev': 'Précédent', 'player.next': 'Suivant',
  'player.back10': 'Reculer de 10 secondes', 'player.fwd10': 'Avancer de 10 secondes', 'player.seek': 'Position', 'player.mute': 'Son',
  'player.fill': "Remplir l'écran", 'player.fill.on': 'Image agrandie', 'player.fill.off': 'Image entière', 'player.rotate': 'Pivoter',
  'player.fullscreen': 'Plein écran', 'player.pip': "Image dans l'image", 'player.minimize': 'Réduire', 'player.stop': 'Arrêter la lecture',
  'player.channels': 'Chaînes', 'player.nowPlaying': 'En cours', 'player.tapToPlay': 'Touchez pour lancer la lecture',
  'player.reconnecting': 'Reconnexion…', 'player.resumed': 'Reprise à {time}', 'player.restart': 'Depuis le début',
  'player.audio': 'Langue audio', 'player.subs': 'Sous-titres', 'player.subs.off': 'Désactivés', 'player.speed': 'Vitesse',
  'epg.now': 'En ce moment',

  'err.generic.title': 'Lecture impossible', 'err.generic.live': 'Cette chaîne ne répond pas pour le moment.',
  'err.generic.text': 'Ce contenu ne peut pas être lu pour le moment.',
  'err.insecure.title': 'Flux http:// bloqué',
  'err.insecure.ios': "Cette chaîne est diffusée en http:// (non sécurisé) et iOS interdit de la lire dans une app web. Ouvrez-la avec le lecteur iOS ou avec VLC.",
  'err.insecure.text': "Cette chaîne est diffusée en http:// (non sécurisé) et le navigateur interdit de la lire ici. Ouvrez-la dans un nouvel onglet ou avec VLC.",
  'err.format.title': 'Format {ext} non pris en charge', 'err.format.text': 'Le lecteur intégré ne lit pas ce type de fichier. {name} le lit sans problème.',
  'err.unsupported.title': 'Lien non pris en charge', 'err.unsupported.text': 'Ce type de lien ne peut pas être lu dans une app web. Ouvrez-le avec {name}.',
  'err.offline.title': 'Pas de connexion', 'err.offline.text': 'Vérifiez votre connexion Internet, puis réessayez.',
  'err.missing.title': 'Contenu introuvable', 'err.missing.text': "La source de ce contenu n'est plus disponible.",
  'err.handoff.title': 'Lecture en cours ailleurs', 'err.handoff.text': 'La lecture continue en dehors de Flux TV. Elle est arrêtée ici pour libérer votre connexion.',
  'err.handoff.app': "La lecture a été envoyée à {name}. Si rien ne s'est ouvert, installez {name} depuis l'App Store.", 'err.btn.iosPlayer': 'Lecteur iOS', 'err.btn.browser': 'Nouvel onglet', 'err.btn.openIn': 'Ouvrir dans {name}', 'err.btn.resumeHere': 'Reprendre ici',
  'err.getPlayer': "Obtenir {name} sur l'App Store",

  'settings.title': 'Réglages', 'settings.sources': 'Sources', 'settings.sources.empty': "Aucune source pour l'instant.",
  'settings.playback': 'Lecture', 'settings.extPlayer': 'Lecteur externe', 'settings.liveFormat': 'Format des chaînes', 'settings.format.auto': 'Automatique',
  'settings.resume': 'Reprendre où je me suis arrêté', 'settings.autoNext': 'Épisode suivant automatique',
  'settings.playback.note': 'Le lecteur externe sert pour les flux que le navigateur ne peut pas lire (http://, MKV, TS).',
  'settings.display': 'Affichage', 'settings.lang': 'Langue', 'settings.lang.auto': 'Automatique', 'settings.liveView': 'Liste des chaînes',
  'settings.view.list': 'Lignes', 'settings.view.grid': 'Vignettes',
  'settings.data': 'Données', 'settings.autoRefresh': 'Mise à jour quotidienne des sources', 'settings.proxy': 'Relais', 'settings.on': 'Activé', 'settings.off': 'Désactivé',
  'settings.clearHistory': "Effacer l'historique", 'settings.clearHistory.text': 'Les chaînes vues récemment et les positions de lecture seront effacées.',
  'settings.reset': "Réinitialiser l'app", 'settings.reset.text': 'Toutes les sources, tous les favoris et tous les réglages seront supprimés de cet appareil.',
  'settings.reset.confirm': 'Tout supprimer', 'settings.about': 'À propos', 'settings.version': 'Version',

  'toast.fav.on': 'Ajouté aux favoris', 'toast.fav.off': 'Retiré des favoris', 'toast.copied': 'Lien copié', 'toast.copyFailed': 'Copie impossible',
  'toast.deleted': 'Supprimé', 'toast.saved': 'Enregistré', 'toast.cleared': 'Historique effacé',
  'own.edit': 'Modifier la chaîne', 'own.delete.title': 'Supprimer cette chaîne ?',

  'proxy.lead': "Un relais est un petit service personnel (par exemple un Worker Cloudflare) qui permet de joindre un fournisseur en http:// depuis l'app. Facultatif.",
  'proxy.url': 'Adresse du relais', 'proxy.video': 'Utiliser aussi pour la vidéo',
  'proxy.note': "Le relais voit passer vos identifiants : n'utilisez que le vôtre.", 'proxy.invalid': "L'adresse du relais doit commencer par https://",

  'install.title': "Installer l'app", 'install.lead': "Installez {name} sur votre écran d'accueil",
  'install.why': "L'app s'ouvre en plein écran, avec sa propre icône, comme une app de l'App Store.",
  'install.s1': 'Touchez Partager', 'install.s1.ios': "En bas de Safari. Sur les versions récentes, touchez d'abord ••• puis Partager.",
  'install.s1.other': 'Ouvrez le menu de votre navigateur.',
  'install.s2': "Sur l'écran d'accueil", 'install.s2.text': "Faites défiler la liste et choisissez « Sur l'écran d'accueil ».",
  'install.s3': 'Ajouter', 'install.s3.text': "Touchez Ajouter : l'icône {name} apparaît avec vos apps.",
  'install.note': "Ajoutez vos sources après l'installation, dans l'app installée : Safari et l'app installée ne partagent pas leurs données. Si l'option n'apparaît pas, ouvrez d'abord cette page dans Safari.",
  'install.button': 'Installer', 'install.later': 'Plus tard',

  'demo.cat.live': 'Démonstration', 'demo.cat.films': 'Films de démonstration', 'demo.live': 'Direct de test', 'demo.pattern': 'Mire de test',
};

const en = {
  'a.back': 'Back', 'a.cancel': 'Cancel', 'a.clear': 'Clear', 'a.close': 'Close', 'a.copyLink': 'Copy link',
  'a.delete': 'Delete', 'a.details': 'View details', 'a.edit': 'Edit', 'a.fav': 'Add to favourites',
  'a.unfav': 'Remove from favourites', 'a.loading': 'Loading', 'a.more': 'More options', 'a.ok': 'OK', 'a.retry': 'Try again',
  'a.save': 'Save', 'a.seeAll': 'See all', 'a.watch': 'Watch',

  'tab.home': 'Home', 'tab.live': 'Live', 'tab.vod': 'Films', 'tab.series': 'Series', 'tab.search': 'Search',
  'kind.live': 'Channel', 'kind.vod': 'Film', 'kind.series': 'Series',

  'cat.all': 'All categories', 'cat.everything': 'All', 'cat.favs': 'Favourites', 'cat.filter': 'Filter categories', 'cat.other': 'Other',
  'count.live': '{n} channel|{n} channels', 'count.vod': '{n} film|{n} films', 'count.series': '{n} series|{n} series',

  'welcome.lead': 'All your channels, films and series in one app. Add your subscription or your own links.',
  'welcome.demo': 'Try the demo',
  'welcome.p1': 'Xtream Codes account: server, username and password',
  'welcome.p2': 'M3U playlists by link or file, and channels added one by one',
  'welcome.p3': 'Your login details stay on this device',
  'legal.short': 'Flux TV is a player: the app provides no channels. Only add content you have a legal right to watch.',
  'legal.long': 'Flux TV is a media player. The app neither contains nor provides any content; you are responsible for the sources you add. Your sources, login details and favourites are stored on this device only.',

  'hero.resume': 'Back to live', 'hero.favorite': 'Favourite', 'hero.discover': 'Discover', 'hero.film': 'Film', 'hero.series': 'Series',
  'home.continue': 'Continue watching', 'home.favs': 'Favourite channels', 'home.mylist': 'My list', 'home.recent': 'Recently watched',
  'home.films': 'Latest films', 'home.series': 'Series',

  'live.view': 'Change layout',
  'sort.title': 'Sort', 'sort.default': 'Provider order', 'sort.recent': 'Recently added', 'sort.az': 'A to Z', 'sort.rating': 'Top rated',
  'empty.fav.title': 'No favourites yet', 'empty.fav.text': 'Tap the star on a channel, film or series to find it here.',
  'empty.kind.title': 'Nothing to show', 'empty.kind.text': 'This category is empty.',

  'search.placeholder': 'Channels, films, series', 'search.recent': 'Recent', 'search.hint.title': 'Search',
  'search.hint.text': 'Type the name of a channel, film or series.', 'search.none.title': 'No results',
  'search.none.text': 'Nothing matches “{q}”.', 'search.more': 'Show all {n} channels',

  'src.add': 'Add a source',
  'src.xtream': 'Xtream Codes account', 'src.xtream.desc': 'Server, username and password of your subscription',
  'src.m3u': 'M3U link', 'src.m3u.desc': 'Address of a .m3u or .m3u8 playlist',
  'src.file': 'M3U file', 'src.file.desc': 'Import a playlist from the Files app',
  'src.channel': 'Channel by link', 'src.channel.desc': 'Add one channel with its direct link',
  'src.demo': 'Demo', 'src.demo.desc': 'A few free test streams to try the app',
  'src.added': 'Source added: {what}', 'src.added.channel': 'Channel saved to My channels',
  'src.emptyContent': 'Empty', 'src.disabled': 'Hidden',
  'src.type.xtream': 'Xtream Codes account', 'src.type.m3u': 'M3U playlist by link', 'src.type.file': 'Imported M3U playlist',
  'src.type.custom': 'Channels added by hand', 'src.type.free': 'Free, legal bouquet, updated daily', 'src.type.demo': 'Demo streams',
  'src.address': 'Server', 'src.content': 'Content', 'src.updated': 'Updated', 'src.expires': 'Subscription until', 'src.connections': 'Simultaneous connections',
  'src.refresh': 'Refresh now', 'src.refreshed': 'Up to date: {what}', 'src.rename': 'Rename', 'src.enabled': 'Show this source',
  'src.delete': 'Delete source', 'src.delete.title': 'Delete this source?', 'src.delete.text': '“{name}” and its favourites will be removed from the app.',
  'src.reloadFailed': 'Could not reload “{name}”',
  'free.pack.world': 'Free channels worldwide', 'free.pack.ma': 'Morocco (official)', 'free.pack.plutoFr': 'Pluto TV France', 'free.pack.rakutenFr': 'Rakuten TV France', 'free.pack.plutoUk': 'Pluto TV UK', 'free.pack.samsungUk': 'Samsung TV Plus UK', 'free.pack.plutoUs': 'Pluto TV USA', 'free.pack.samsungUs': 'Samsung TV Plus USA', 'free.pack.plutoEs': 'Pluto TV España', 'free.pack.plutoIt': 'Pluto TV Italia', 'source.free': 'Free channels', 'src.free': 'Free channels worldwide', 'src.free.desc': 'Over 2,000 live channels offered by their broadcasters, Pluto TV, Samsung TV Plus and Rakuten TV', 'welcome.free': 'Add the free channels', 'free.adding': 'Adding the free channels…', 'free.failed': 'The free channels could not be loaded. Try again from Add a source.', 'source.mine': 'My channels', 'source.demo': 'Demo', 'source.untitled': 'Unnamed source', 'source.file': 'Imported playlist',

  'f.name': 'Name', 'f.name.ph': 'E.g. My subscription', 'f.optional': 'Optional',
  'f.server': 'Server address', 'f.username': 'Username', 'f.username.ph': 'Username', 'f.password': 'Password',
  'f.showPassword': 'Show password', 'f.connect': 'Connect',
  'f.privacy': 'Your login details are stored on this device only.',
  'f.linkDetected': 'Link recognised: fields filled in',
  'f.m3uUrl': 'Playlist link', 'f.addPlaylist': 'Add playlist',
  'f.channelName': 'Channel name', 'f.channelName.ph': 'E.g. My channel', 'f.streamUrl': 'Stream link', 'f.logo': 'Logo link',
  'f.group': 'Category', 'f.group.ph': 'E.g. Sport', 'f.addChannel': 'Add channel',
  'f.httpsTip': 'Prefer an https:// link ending in .m3u8: that is the format played directly in the app.',

  'p.connecting': 'Connecting…', 'p.connected': 'Connected, loading…', 'p.live': 'Loading channels…', 'p.vod': 'Loading films…',
  'p.series': 'Loading series…', 'p.download': 'Downloading…', 'p.bytes': 'Downloading… {size}', 'p.parsing': 'Reading the playlist…',
  'p.saving': 'Saving…', 'p.reading': 'Reading the file…',

  'e.generic.title': 'That did not work', 'e.generic.text': 'Something unexpected went wrong. Try again.',
  'e.input.title': 'Missing details', 'e.input.xtream': 'Enter the server address, username and password.',
  'e.input.url': 'Enter a full link starting with http:// or https://.', 'e.input.channel': 'Enter a name and a full stream link.',
  'e.auth.title': 'Login refused', 'e.auth.text': 'The server does not accept this username or password. Check capital letters and spaces.',
  'e.account.title': 'Account not active ({status})', 'e.account.expired': 'This subscription has expired. Contact your provider.',
  'e.account.text': 'This account is not active. Contact your provider.',
  'e.insecure.title': 'http:// address blocked',
  'e.insecure.text': 'This server can only be reached over http:// (not secure). An installed web app cannot call it directly: this is a browser security rule.',
  'e.blocked.title': 'Server unreachable',
  'e.blocked.text': 'The server does not answer, or it refuses requests from web apps. Check the address and your connection.',
  'e.timeout.title': 'Timed out', 'e.timeout.text': 'The server is taking too long to answer. Try again in a moment.',
  'e.http.title': 'Server error ({status})', 'e.http.404': 'This link does not exist or no longer exists.', 'e.http.403': 'The server refuses access to this link.',
  'e.http.text': 'The server answered with an error. Try again later.',
  'e.parse.title': 'Unreadable playlist', 'e.parse.text': 'This link does not return an M3U playlist.',
  'e.parse.xtream.title': 'Server not recognised', 'e.parse.xtream': 'This address does not answer like an Xtream Codes server. Check the address and port.',
  'e.empty.title': 'Empty playlist', 'e.empty.text': 'No channel was found in this source.',
  'e.file.big': 'File too large (200 MB maximum).',
  'e.tips.lead': 'What you can do:', 'e.tips.https': 'Ask your provider for an https:// address, then try again.',
  'e.tips.manual': 'Download the playlist, then import the file:', 'time.now': 'just now', 'e.tips.download': 'Download', 'e.tips.import': 'Import the file',

  'detail.play': 'Play', 'detail.resume': 'Resume at {time}', 'detail.tryHere': 'Try here anyway',
  'detail.format': 'Safari cannot play the {ext} format. {name} plays it fine.', 'detail.minutes': '{n} min',
  'detail.genre': 'Genre', 'detail.cast': 'Cast', 'detail.director': 'Director',
  'series.episodes': 'Episodes', 'series.episodeN': 'Episode {n}', 'series.episodesN': '{n} episode|{n} episodes',
  'series.seasons': '{n} season|{n} seasons', 'series.season': 'Season {n}', 'series.resume': 'Resume {code}', 'series.start': 'Play {code}',
  'series.failed': 'Could not load the episodes.', 'series.none': 'No episode available.',

  'player.live': 'Live', 'player.play': 'Play', 'player.pause': 'Pause', 'player.prev': 'Previous', 'player.next': 'Next',
  'player.back10': 'Back 10 seconds', 'player.fwd10': 'Forward 10 seconds', 'player.seek': 'Position', 'player.mute': 'Sound',
  'player.fill': 'Fill the screen', 'player.fill.on': 'Picture enlarged', 'player.fill.off': 'Whole picture', 'player.rotate': 'Rotate',
  'player.fullscreen': 'Full screen', 'player.pip': 'Picture in picture', 'player.minimize': 'Minimise', 'player.stop': 'Stop playback',
  'player.channels': 'Channels', 'player.nowPlaying': 'Now playing', 'player.tapToPlay': 'Tap to start playback',
  'player.reconnecting': 'Reconnecting…', 'player.resumed': 'Resumed at {time}', 'player.restart': 'From the start',
  'player.audio': 'Audio language', 'player.subs': 'Subtitles', 'player.subs.off': 'Off', 'player.speed': 'Speed',
  'epg.now': 'Now',

  'err.generic.title': 'Cannot play', 'err.generic.live': 'This channel is not answering right now.',
  'err.generic.text': 'This content cannot be played right now.',
  'err.insecure.title': 'http:// stream blocked',
  'err.insecure.ios': 'This channel is broadcast over http:// (not secure) and iOS does not let a web app play it. Open it with the iOS player or with VLC.',
  'err.insecure.text': 'This channel is broadcast over http:// (not secure) and the browser will not play it here. Open it in a new tab or with VLC.',
  'err.format.title': '{ext} format not supported', 'err.format.text': 'The built-in player cannot read this type of file. {name} plays it fine.',
  'err.unsupported.title': 'Link not supported', 'err.unsupported.text': 'This type of link cannot be played in a web app. Open it with {name}.',
  'err.offline.title': 'No connection', 'err.offline.text': 'Check your Internet connection, then try again.',
  'err.missing.title': 'Content not found', 'err.missing.text': 'The source of this content is no longer available.',
  'err.handoff.title': 'Playing elsewhere', 'err.handoff.text': 'Playback continues outside Flux TV. It has stopped here to free your connection.',
  'err.handoff.app': 'Playback was sent to {name}. If nothing opened, install {name} from the App Store.', 'err.btn.iosPlayer': 'iOS player', 'err.btn.browser': 'New tab', 'err.btn.openIn': 'Open in {name}', 'err.btn.resumeHere': 'Resume here',
  'err.getPlayer': 'Get {name} on the App Store',

  'settings.title': 'Settings', 'settings.sources': 'Sources', 'settings.sources.empty': 'No source yet.',
  'settings.playback': 'Playback', 'settings.extPlayer': 'External player', 'settings.liveFormat': 'Channel format', 'settings.format.auto': 'Automatic',
  'settings.resume': 'Resume where I stopped', 'settings.autoNext': 'Play next episode automatically',
  'settings.playback.note': 'The external player is used for streams the browser cannot play (http://, MKV, TS).',
  'settings.display': 'Display', 'settings.lang': 'Language', 'settings.lang.auto': 'Automatic', 'settings.liveView': 'Channel list',
  'settings.view.list': 'Rows', 'settings.view.grid': 'Tiles',
  'settings.data': 'Data', 'settings.autoRefresh': 'Update sources daily', 'settings.proxy': 'Relay', 'settings.on': 'On', 'settings.off': 'Off',
  'settings.clearHistory': 'Clear history', 'settings.clearHistory.text': 'Recently watched channels and playback positions will be cleared.',
  'settings.reset': 'Reset the app', 'settings.reset.text': 'All sources, favourites and settings will be deleted from this device.',
  'settings.reset.confirm': 'Delete everything', 'settings.about': 'About', 'settings.version': 'Version',

  'toast.fav.on': 'Added to favourites', 'toast.fav.off': 'Removed from favourites', 'toast.copied': 'Link copied', 'toast.copyFailed': 'Could not copy',
  'toast.deleted': 'Deleted', 'toast.saved': 'Saved', 'toast.cleared': 'History cleared',
  'own.edit': 'Edit channel', 'own.delete.title': 'Delete this channel?',

  'proxy.lead': 'A relay is a small personal service (a Cloudflare Worker, for example) that lets the app reach an http:// provider. Optional.',
  'proxy.url': 'Relay address', 'proxy.video': 'Also use it for video',
  'proxy.note': 'The relay sees your login details: only use your own.', 'proxy.invalid': 'The relay address must start with https://',

  'install.title': 'Install the app', 'install.lead': 'Install {name} on your Home Screen',
  'install.why': 'The app opens full screen with its own icon, like an App Store app.',
  'install.s1': 'Tap Share', 'install.s1.ios': 'At the bottom of Safari. On recent versions, tap ••• first, then Share.',
  'install.s1.other': 'Open your browser menu.',
  'install.s2': 'Add to Home Screen', 'install.s2.text': 'Scroll the list and choose “Add to Home Screen”.',
  'install.s3': 'Add', 'install.s3.text': 'Tap Add: the {name} icon appears with your apps.',
  'install.note': 'Add your sources after installing, in the installed app: Safari and the installed app do not share their data. If the option is missing, open this page in Safari first.',
  'install.button': 'Install', 'install.later': 'Later',

  'demo.cat.live': 'Demo', 'demo.cat.films': 'Demo films', 'demo.live': 'Live test stream', 'demo.pattern': 'Test pattern',
};

const ar = {
  'a.back': 'رجوع', 'a.cancel': 'إلغاء', 'a.clear': 'مسح', 'a.close': 'إغلاق', 'a.copyLink': 'نسخ الرابط',
  'a.delete': 'حذف', 'a.details': 'عرض التفاصيل', 'a.edit': 'تعديل', 'a.fav': 'إضافة إلى المفضلة',
  'a.unfav': 'إزالة من المفضلة', 'a.loading': 'جارٍ التحميل', 'a.more': 'خيارات أخرى', 'a.ok': 'موافق', 'a.retry': 'إعادة المحاولة',
  'a.save': 'حفظ', 'a.seeAll': 'عرض الكل', 'a.watch': 'مشاهدة',

  'tab.home': 'الرئيسية', 'tab.live': 'مباشر', 'tab.vod': 'أفلام', 'tab.series': 'مسلسلات', 'tab.search': 'بحث',
  'kind.live': 'قناة', 'kind.vod': 'فيلم', 'kind.series': 'مسلسل',

  'cat.all': 'كل الفئات', 'cat.everything': 'الكل', 'cat.favs': 'المفضلة', 'cat.filter': 'تصفية الفئات', 'cat.other': 'أخرى',
  'count.live': '{n} قناة', 'count.vod': '{n} فيلم', 'count.series': '{n} مسلسل',

  'welcome.lead': 'كل قنواتك وأفلامك ومسلسلاتك في تطبيق واحد. أضف اشتراكك أو روابطك الخاصة.',
  'welcome.demo': 'جرّب العرض التجريبي',
  'welcome.p1': 'حساب Xtream Codes: الخادم واسم المستخدم وكلمة المرور',
  'welcome.p2': 'قوائم M3U عبر رابط أو ملف، وقنوات تضيفها واحدة تلو الأخرى',
  'welcome.p3': 'بيانات دخولك تبقى على هذا الجهاز فقط',
  'legal.short': 'Flux TV مشغّل فقط: التطبيق لا يوفّر أي قناة. أضف فقط المحتوى الذي يحق لك مشاهدته قانونيًا.',
  'legal.long': 'Flux TV مشغّل وسائط. التطبيق لا يحتوي على أي محتوى ولا يوفّره، وأنت المسؤول عن المصادر التي تضيفها. مصادرك وبيانات دخولك ومفضلتك محفوظة على هذا الجهاز فقط.',

  'hero.resume': 'متابعة البث المباشر', 'hero.favorite': 'من المفضلة', 'hero.discover': 'اكتشف', 'hero.film': 'فيلم', 'hero.series': 'مسلسل',
  'home.continue': 'متابعة المشاهدة', 'home.favs': 'القنوات المفضلة', 'home.mylist': 'قائمتي', 'home.recent': 'شوهدت مؤخرًا',
  'home.films': 'أحدث الأفلام', 'home.series': 'مسلسلات',

  'live.view': 'تغيير طريقة العرض',
  'sort.title': 'ترتيب', 'sort.default': 'ترتيب المزوّد', 'sort.recent': 'المضافة حديثًا', 'sort.az': 'أبجديًا', 'sort.rating': 'الأعلى تقييمًا',
  'empty.fav.title': 'لا توجد مفضلة بعد', 'empty.fav.text': 'اضغط على نجمة أي قناة أو فيلم أو مسلسل لتجده هنا.',
  'empty.kind.title': 'لا يوجد ما يُعرض', 'empty.kind.text': 'هذه الفئة فارغة.',

  'search.placeholder': 'قنوات، أفلام، مسلسلات', 'search.recent': 'الأخيرة', 'search.hint.title': 'بحث',
  'search.hint.text': 'اكتب اسم قناة أو فيلم أو مسلسل.', 'search.none.title': 'لا توجد نتائج',
  'search.none.text': 'لا شيء يطابق «{q}».', 'search.more': 'عرض كل القنوات ({n})',

  'src.add': 'إضافة مصدر',
  'src.xtream': 'حساب Xtream Codes', 'src.xtream.desc': 'الخادم واسم المستخدم وكلمة المرور لاشتراكك',
  'src.m3u': 'رابط M3U', 'src.m3u.desc': 'عنوان قائمة تشغيل ‎\u200e.m3u أو ‎\u200e.m3u8',
  'src.file': 'ملف M3U', 'src.file.desc': 'استيراد قائمة تشغيل من تطبيق الملفات',
  'src.channel': 'قناة عبر رابط', 'src.channel.desc': 'إضافة قناة واحدة برابطها المباشر',
  'src.demo': 'عرض تجريبي', 'src.demo.desc': 'بعض البثوث التجريبية المجانية لتجربة التطبيق',
  'src.added': 'تمت إضافة المصدر: {what}', 'src.added.channel': 'تم حفظ القناة في «قنواتي»',
  'src.emptyContent': 'فارغ', 'src.disabled': 'مخفي',
  'src.type.xtream': 'حساب Xtream Codes', 'src.type.m3u': 'قائمة M3U عبر رابط', 'src.type.file': 'قائمة M3U مستوردة',
  'src.type.custom': 'قنوات مضافة يدويًا', 'src.type.free': 'باقة مجانية وقانونية تُحدَّث يوميًا', 'src.type.demo': 'بثوث تجريبية',
  'src.address': 'الخادم', 'src.content': 'المحتوى', 'src.updated': 'آخر تحديث', 'src.expires': 'الاشتراك حتى', 'src.connections': 'الاتصالات المتزامنة',
  'src.refresh': 'تحديث الآن', 'src.refreshed': 'تم التحديث: {what}', 'src.rename': 'إعادة التسمية', 'src.enabled': 'إظهار هذا المصدر',
  'src.delete': 'حذف المصدر', 'src.delete.title': 'حذف هذا المصدر؟', 'src.delete.text': 'سيُزال «{name}» ومفضلته من التطبيق.',
  'src.reloadFailed': 'تعذّر إعادة تحميل «{name}»',
  'free.pack.world': 'قنوات مجانية من العالم', 'free.pack.ma': 'المغرب (رسمية)', 'free.pack.plutoFr': 'Pluto TV فرنسا', 'free.pack.rakutenFr': 'Rakuten TV فرنسا', 'free.pack.plutoUk': 'Pluto TV بريطانيا', 'free.pack.samsungUk': 'Samsung TV Plus بريطانيا', 'free.pack.plutoUs': 'Pluto TV أمريكا', 'free.pack.samsungUs': 'Samsung TV Plus أمريكا', 'free.pack.plutoEs': 'Pluto TV إسبانيا', 'free.pack.plutoIt': 'Pluto TV إيطاليا', 'source.free': 'قنوات مجانية', 'src.free': 'قنوات مجانية من العالم', 'src.free.desc': 'أكثر من 2000 قناة مباشرة من أصحابها ومن Pluto TV وSamsung TV Plus وRakuten TV', 'welcome.free': 'إضافة القنوات المجانية', 'free.adding': 'جارٍ إضافة القنوات المجانية…', 'free.failed': 'تعذّر تحميل القنوات المجانية. أعد المحاولة من «إضافة مصدر».', 'source.mine': 'قنواتي', 'source.demo': 'عرض تجريبي', 'source.untitled': 'مصدر بلا اسم', 'source.file': 'قائمة مستوردة',

  'f.name': 'الاسم', 'f.name.ph': 'مثال: اشتراكي', 'f.optional': 'اختياري',
  'f.server': 'عنوان الخادم', 'f.username': 'اسم المستخدم', 'f.username.ph': 'اسم المستخدم', 'f.password': 'كلمة المرور',
  'f.showPassword': 'إظهار كلمة المرور', 'f.connect': 'اتصال',
  'f.privacy': 'بيانات دخولك محفوظة على هذا الجهاز فقط.',
  'f.linkDetected': 'تم التعرف على الرابط وتعبئة الحقول',
  'f.m3uUrl': 'رابط قائمة التشغيل', 'f.addPlaylist': 'إضافة القائمة',
  'f.channelName': 'اسم القناة', 'f.channelName.ph': 'مثال: قناتي', 'f.streamUrl': 'رابط البث', 'f.logo': 'رابط الشعار',
  'f.group': 'الفئة', 'f.group.ph': 'مثال: رياضة', 'f.addChannel': 'إضافة القناة',
  'f.httpsTip': 'يُفضَّل رابط https://\u200e‎ ينتهي بـ ‎\u200e.m3u8 فهو الصيغة التي تُشغَّل مباشرة داخل التطبيق.',

  'p.connecting': 'جارٍ الاتصال…', 'p.connected': 'تم الاتصال، جارٍ التحميل…', 'p.live': 'تحميل القنوات…', 'p.vod': 'تحميل الأفلام…',
  'p.series': 'تحميل المسلسلات…', 'p.download': 'جارٍ التنزيل…', 'p.bytes': 'جارٍ التنزيل… {size}', 'p.parsing': 'قراءة قائمة التشغيل…',
  'p.saving': 'جارٍ الحفظ…', 'p.reading': 'قراءة الملف…',

  'e.generic.title': 'لم تنجح العملية', 'e.generic.text': 'حدث خطأ غير متوقع. حاول مرة أخرى.',
  'e.input.title': 'بيانات ناقصة', 'e.input.xtream': 'أدخل عنوان الخادم واسم المستخدم وكلمة المرور.',
  'e.input.url': 'أدخل رابطًا كاملًا يبدأ بـ http://\u200e‎ أو https://\u200e‎.', 'e.input.channel': 'أدخل اسمًا ورابط بث كاملًا.',
  'e.auth.title': 'بيانات الدخول مرفوضة', 'e.auth.text': 'الخادم لا يقبل اسم المستخدم أو كلمة المرور. تحقق من الأحرف الكبيرة والمسافات.',
  'e.account.title': 'الحساب غير نشط ({status})', 'e.account.expired': 'انتهت صلاحية هذا الاشتراك. تواصل مع مزوّدك.',
  'e.account.text': 'هذا الحساب غير نشط. تواصل مع مزوّدك.',
  'e.insecure.title': 'عنوان http://\u200e‎ محظور',
  'e.insecure.text': 'هذا الخادم متاح عبر http://\u200e‎ فقط (غير آمن). لا يستطيع تطبيق ويب مثبَّت الاتصال به مباشرة: هذه قاعدة أمان في المتصفح.',
  'e.blocked.title': 'تعذّر الوصول إلى الخادم',
  'e.blocked.text': 'الخادم لا يستجيب، أو يرفض الطلبات القادمة من تطبيقات الويب. تحقق من العنوان ومن اتصالك.',
  'e.timeout.title': 'انتهت المهلة', 'e.timeout.text': 'الخادم يستغرق وقتًا طويلًا للرد. حاول بعد قليل.',
  'e.http.title': 'خطأ من الخادم ({status})', 'e.http.404': 'هذا الرابط غير موجود أو لم يعد موجودًا.', 'e.http.403': 'الخادم يرفض الوصول إلى هذا الرابط.',
  'e.http.text': 'ردّ الخادم بخطأ. حاول لاحقًا.',
  'e.parse.title': 'قائمة غير مقروءة', 'e.parse.text': 'هذا الرابط لا يُرجع قائمة M3U.',
  'e.parse.xtream.title': 'خادم غير معروف', 'e.parse.xtream': 'هذا العنوان لا يستجيب كخادم Xtream Codes. تحقق من العنوان والمنفذ.',
  'e.empty.title': 'قائمة فارغة', 'e.empty.text': 'لم يُعثر على أي قناة في هذا المصدر.',
  'e.file.big': 'الملف كبير جدًا (الحد الأقصى 200 ميغابايت).',
  'e.tips.lead': 'ما الحل؟', 'e.tips.https': 'اطلب من مزوّدك عنوانًا يبدأ بـ https://\u200e‎ ثم أعد المحاولة.',
  'e.tips.manual': 'نزّل قائمة التشغيل ثم استورد الملف:', 'time.now': 'الآن', 'e.tips.download': 'تنزيل', 'e.tips.import': 'استيراد الملف',

  'detail.play': 'تشغيل', 'detail.resume': 'متابعة من {time}', 'detail.tryHere': 'المحاولة هنا على أي حال',
  'detail.format': 'متصفح Safari لا يشغّل صيغة {ext}. تطبيق {name} يشغّلها بلا مشاكل.', 'detail.minutes': '{n} د',
  'detail.genre': 'النوع', 'detail.cast': 'بطولة', 'detail.director': 'إخراج',
  'series.episodes': 'الحلقات', 'series.episodeN': 'الحلقة {n}', 'series.episodesN': '{n} حلقة',
  'series.seasons': '{n} موسم', 'series.season': 'الموسم {n}', 'series.resume': 'متابعة {code}', 'series.start': 'تشغيل {code}',
  'series.failed': 'تعذّر تحميل الحلقات.', 'series.none': 'لا توجد حلقات متاحة.',

  'player.live': 'مباشر', 'player.play': 'تشغيل', 'player.pause': 'إيقاف مؤقت', 'player.prev': 'السابق', 'player.next': 'التالي',
  'player.back10': 'رجوع 10 ثوانٍ', 'player.fwd10': 'تقديم 10 ثوانٍ', 'player.seek': 'الموضع', 'player.mute': 'الصوت',
  'player.fill': 'ملء الشاشة بالصورة', 'player.fill.on': 'الصورة مكبَّرة', 'player.fill.off': 'الصورة كاملة', 'player.rotate': 'تدوير',
  'player.fullscreen': 'ملء الشاشة', 'player.pip': 'صورة داخل صورة', 'player.minimize': 'تصغير', 'player.stop': 'إيقاف التشغيل',
  'player.channels': 'القنوات', 'player.nowPlaying': 'يُعرض الآن', 'player.tapToPlay': 'اضغط لبدء التشغيل',
  'player.reconnecting': 'إعادة الاتصال…', 'player.resumed': 'المتابعة من {time}', 'player.restart': 'من البداية',
  'player.audio': 'لغة الصوت', 'player.subs': 'الترجمة', 'player.subs.off': 'بدون', 'player.speed': 'السرعة',
  'epg.now': 'الآن',

  'err.generic.title': 'تعذّر التشغيل', 'err.generic.live': 'هذه القناة لا تستجيب حاليًا.',
  'err.generic.text': 'لا يمكن تشغيل هذا المحتوى حاليًا.',
  'err.insecure.title': 'بث http://\u200e‎ محظور',
  'err.insecure.ios': 'هذه القناة تُبث عبر http://\u200e‎ (غير آمن) ونظام iOS يمنع تشغيلها داخل تطبيق ويب. افتحها بمشغّل iOS أو بتطبيق VLC.',
  'err.insecure.text': 'هذه القناة تُبث عبر http://\u200e‎ (غير آمن) والمتصفح يمنع تشغيلها هنا. افتحها في تبويب جديد أو بتطبيق VLC.',
  'err.format.title': 'صيغة {ext} غير مدعومة', 'err.format.text': 'المشغّل المدمج لا يقرأ هذا النوع من الملفات. تطبيق {name} يشغّله بلا مشاكل.',
  'err.unsupported.title': 'رابط غير مدعوم', 'err.unsupported.text': 'لا يمكن تشغيل هذا النوع من الروابط داخل تطبيق ويب. افتحه بتطبيق {name}.',
  'err.offline.title': 'لا يوجد اتصال', 'err.offline.text': 'تحقق من اتصالك بالإنترنت ثم أعد المحاولة.',
  'err.missing.title': 'المحتوى غير موجود', 'err.missing.text': 'مصدر هذا المحتوى لم يعد متاحًا.',
  'err.handoff.title': 'التشغيل جارٍ في مكان آخر', 'err.handoff.text': 'يستمر التشغيل خارج Flux TV، وقد أُوقف هنا لتحرير اتصالك.',
  'err.handoff.app': 'أُرسل التشغيل إلى {name}. إن لم يُفتح شيء فثبّت {name} من App Store.', 'err.btn.iosPlayer': 'مشغّل iOS', 'err.btn.browser': 'تبويب جديد', 'err.btn.openIn': 'فتح في {name}', 'err.btn.resumeHere': 'المتابعة هنا',
  'err.getPlayer': 'الحصول على {name} من App Store',

  'settings.title': 'الإعدادات', 'settings.sources': 'المصادر', 'settings.sources.empty': 'لا توجد مصادر بعد.',
  'settings.playback': 'التشغيل', 'settings.extPlayer': 'المشغّل الخارجي', 'settings.liveFormat': 'صيغة القنوات', 'settings.format.auto': 'تلقائي',
  'settings.resume': 'المتابعة من حيث توقفت', 'settings.autoNext': 'تشغيل الحلقة التالية تلقائيًا',
  'settings.playback.note': 'يُستخدم المشغّل الخارجي للبثوث التي لا يستطيع المتصفح تشغيلها (http://\u200e‎ و MKV و TS).',
  'settings.display': 'العرض', 'settings.lang': 'اللغة', 'settings.lang.auto': 'تلقائي', 'settings.liveView': 'قائمة القنوات',
  'settings.view.list': 'صفوف', 'settings.view.grid': 'مربعات',
  'settings.data': 'البيانات', 'settings.autoRefresh': 'تحديث المصادر يوميًا', 'settings.proxy': 'خدمة الوسيط', 'settings.on': 'مفعّل', 'settings.off': 'معطّل',
  'settings.clearHistory': 'مسح السجل', 'settings.clearHistory.text': 'سيُمسح سجل القنوات التي شوهدت مؤخرًا ومواضع التشغيل.',
  'settings.reset': 'إعادة ضبط التطبيق', 'settings.reset.text': 'ستُحذف كل المصادر والمفضلة والإعدادات من هذا الجهاز.',
  'settings.reset.confirm': 'حذف كل شيء', 'settings.about': 'حول التطبيق', 'settings.version': 'الإصدار',

  'toast.fav.on': 'أُضيف إلى المفضلة', 'toast.fav.off': 'أُزيل من المفضلة', 'toast.copied': 'تم نسخ الرابط', 'toast.copyFailed': 'تعذّر النسخ',
  'toast.deleted': 'تم الحذف', 'toast.saved': 'تم الحفظ', 'toast.cleared': 'تم مسح السجل',
  'own.edit': 'تعديل القناة', 'own.delete.title': 'حذف هذه القناة؟',

  'proxy.lead': 'الوسيط خدمة شخصية صغيرة (مثل Cloudflare Worker) تتيح للتطبيق الوصول إلى مزوّد يعمل عبر http://\u200e‎. اختياري.',
  'proxy.url': 'عنوان الوسيط', 'proxy.video': 'استخدامه للفيديو أيضًا',
  'proxy.note': 'الوسيط يرى بيانات دخولك: استخدم وسيطك الخاص فقط.', 'proxy.invalid': 'يجب أن يبدأ عنوان الوسيط بـ https://\u200e‎',

  'install.title': 'تثبيت التطبيق', 'install.lead': 'ثبّت {name} على الشاشة الرئيسية',
  'install.why': 'يُفتح التطبيق بملء الشاشة وبأيقونته الخاصة، مثل تطبيقات App Store.',
  'install.s1': 'اضغط على «مشاركة»', 'install.s1.ios': 'في أسفل Safari. في الإصدارات الحديثة اضغط أولًا على ••• ثم «مشاركة».',
  'install.s1.other': 'افتح قائمة المتصفح.',
  'install.s2': 'إضافة إلى الشاشة الرئيسية', 'install.s2.text': 'مرّر القائمة واختر «إضافة إلى الشاشة الرئيسية».',
  'install.s3': 'إضافة', 'install.s3.text': 'اضغط «إضافة»: تظهر أيقونة {name} بين تطبيقاتك.',
  'install.note': 'أضف مصادرك بعد التثبيت، داخل التطبيق المثبَّت: Safari والتطبيق المثبَّت لا يتشاركان البيانات. إن لم يظهر الخيار فافتح هذه الصفحة في Safari أولًا.',
  'install.button': 'تثبيت', 'install.later': 'لاحقًا',

  'demo.cat.live': 'عرض تجريبي', 'demo.cat.films': 'أفلام تجريبية', 'demo.live': 'بث مباشر تجريبي', 'demo.pattern': 'صورة اختبار',
};

const DICTS = { fr, en, ar };
export const LANGS = [['fr', 'Français'], ['en', 'English'], ['ar', 'العربية']];
let lang = 'fr';
let dict = fr;

export function detectLang() {
  const saved = (kv.get('settings', {}) || {}).lang;
  if (saved && DICTS[saved]) return saved;
  const prefs = (globalThis.navigator && (navigator.languages || [navigator.language])) || [];
  for (const p of prefs) {
    const code = String(p || '').slice(0, 2).toLowerCase();
    if (DICTS[code]) return code;
  }
  return 'fr';
}

export function initLang() {
  lang = detectLang();
  dict = DICTS[lang];
  if (globalThis.document) {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }
  return lang;
}

export const getLang = () => lang;

function isOne(n) {
  return lang === 'fr' ? n < 2 : n === 1;
}

function fmtNum(n) {
  try {
    return n.toLocaleString(lang === 'ar' ? 'ar-MA' : lang);
  } catch {
    return String(n);
  }
}

export function t(key, vars) {
  let s = dict[key];
  if (s == null) s = fr[key];
  if (s == null) return key;
  if (vars && typeof vars.n === 'number' && s.includes('|')) {
    const parts = s.split('|');
    s = isOne(vars.n) ? parts[0] : parts[1];
  }
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? (typeof vars[k] === 'number' ? fmtNum(vars[k]) : String(vars[k])) : m));
  return s;
}

export const _dicts = DICTS;
