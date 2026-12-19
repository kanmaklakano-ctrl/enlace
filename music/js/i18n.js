// Interface texts: French (reference), English, Arabic.
// "one|other" marks a plural pair chosen from the {n} variable.

import { kv } from './store.js';

const fr = {
  'a.back': 'Retour', 'a.cancel': 'Annuler', 'a.clear': 'Effacer', 'a.close': 'Fermer', 'a.delete': 'Supprimer', 'a.fromStart': 'Depuis le début',
  'a.like': "J'aime", 'a.unlike': "Je n'aime plus", 'a.follow': "S'abonner", 'a.followArtist': 'Suivre', 'a.following': 'Abonné',
  'a.loading': 'Chargement', 'a.more': "Plus d'options", 'a.ok': 'OK', 'a.play': 'Lecture', 'a.remove': 'Retirer', 'a.save': 'Enregistrer',
  'a.seeAll': 'Tout voir', 'a.shuffle': 'Aléatoire',

  'tab.home': 'Accueil', 'tab.search': 'Rechercher', 'tab.radio': 'Radio', 'tab.podcasts': 'Podcasts', 'tab.library': 'Bibliothèque',
  'kind.track': 'Titre', 'kind.radio': 'Radio en direct', 'kind.episode': 'Épisode', 'kind.podcast': 'Podcast', 'kind.playlist': 'Playlist', 'kind.artist': 'Artiste',

  'home.morning': 'Bonjour', 'home.afternoon': 'Bon après-midi', 'home.evening': 'Bonsoir', 'home.night': 'Bonne nuit',
  'home.trending': 'Tendances du moment', 'home.radioCountry': 'Radios : {country}', 'home.news': 'Infos en direct',
  'home.playlists': 'Playlists à la une', 'home.podcasts': 'Podcasts populaires', 'home.recent': 'Écoutés récemment',

  'browse.music': 'Musique par genre', 'browse.radio': 'Radios par style', 'browse.podcasts': 'Podcasts par thème',
  'search.ph': 'Artistes, titres, radios, podcasts', 'search.tracks': 'Titres', 'search.artists': 'Artistes', 'search.radios': 'Radios',
  'search.podcasts': 'Podcasts', 'search.playlists': 'Playlists', 'search.none': 'Aucun résultat', 'search.noneText': 'Rien ne correspond à « {q} ».',

  'radio.categories': 'Styles', 'radio.stations': 'Radios : {country}', 'radio.world': 'Les plus écoutées au monde',
  'radio.none': 'Aucune radio', 'radio.noneText': 'Aucune radio disponible ici pour le moment.',

  'pod.mine': 'Mes abonnements', 'pod.top': 'Top {cat}', 'pod.none': 'Aucun podcast', 'pod.noEpisodes': 'Aucun épisode disponible.',
  'pod.blocked': 'Épisodes indisponibles ici', 'pod.blockedText': "Ce podcast n'autorise pas les apps web à lire sa liste d'épisodes.",
  'pod.openApple': 'Écouter dans Apple Podcasts',

  'lib.liked': 'Titres likés', 'lib.history': 'Historique', 'lib.radios': 'Radios favorites', 'lib.podcasts': 'Podcasts suivis',
  'lib.artists': 'Artistes suivis', 'lib.playlists': 'Playlists', 'lib.newPlaylist': 'Nouvelle playlist', 'lib.name': 'Nom', 'lib.namePh': 'Ma playlist',
  'lib.rename': 'Renommer', 'lib.deletePlaylist': 'Supprimer la playlist', 'lib.noPlaylists': 'Aucune playlist',
  'lib.noPlaylistsText': 'Créez une playlist puis ajoutez-y des titres avec le bouton •••.', 'lib.noLiked': 'Aucun titre liké',
  'lib.noLikedText': 'Touchez le cœur d’un titre pour le retrouver ici.', 'lib.emptySaved': 'Rien pour le moment',
  'lib.emptySavedText': 'Touchez le cœur ou « S’abonner » pour retrouver vos favoris ici.', 'lib.clearHistory': "Effacer l'historique",
  'list.empty': 'Liste vide',

  'm.playNext': 'Lire ensuite', 'm.addQueue': "Ajouter à la file d'attente", 'm.addPlaylist': 'Ajouter à une playlist', 'm.artist': "Voir l'artiste",
  'm.podcast': 'Voir le podcast', 'm.removeFromList': 'Retirer de la playlist', 'm.share': 'Partager',

  'p.play': 'Lecture', 'p.pause': 'Pause', 'p.next': 'Suivant', 'p.prev': 'Précédent', 'p.back': 'Reculer de 15 secondes', 'p.fwd': 'Avancer de 30 secondes',
  'p.shuffle': 'Aléatoire', 'p.repeat': 'Répéter', 'p.seek': 'Position', 'p.live': 'En direct', 'p.open': 'Ouvrir le lecteur', 'p.close': 'Réduire',
  'p.nowPlaying': 'En cours de lecture', 'p.queue': "File d'attente", 'p.upNext': 'À suivre', 'p.queueEmpty': 'Rien à suivre',
  'p.sleep': 'Minuteur de sommeil', 'p.sleepLeft': 'Arrêt dans {n} min', 'p.sleepEnd': 'À la fin du titre', 'p.sleepOff': 'Désactiver le minuteur',
  'p.min': '{n} minutes', 'p.speed': 'Vitesse de lecture',

  'toast.liked': 'Ajouté à vos favoris', 'toast.unliked': 'Retiré de vos favoris', 'toast.next': 'Sera lu ensuite', 'toast.queued': "Ajouté à la file d'attente",
  'toast.autoplay': 'Lecture automatique : titres similaires', 'toast.resumed': 'Reprise à {time}', 'toast.sleep': 'Arrêt dans {n} minutes',
  'toast.slept': 'Minuteur terminé : lecture arrêtée', 'toast.shuffleOn': 'Lecture aléatoire activée', 'toast.shuffleOff': 'Lecture aléatoire désactivée',
  'toast.repeat.off': 'Répétition désactivée', 'toast.repeat.all': 'Répéter la liste', 'toast.repeat.one': 'Répéter le titre',
  'toast.addedTo': 'Ajouté à « {name} »', 'toast.already': 'Déjà dans la playlist', 'toast.created': 'Playlist créée', 'toast.removed': 'Retiré',
  'toast.copied': 'Lien copié', 'toast.copyFailed': 'Copie impossible',

  'err.radio': 'Cette radio ne répond pas pour le moment.', 'err.track': 'Lecture impossible, passage au suivant.',
  'e.load': 'Chargement impossible. Toucher pour réessayer.', 'e.loadText': 'Vérifiez votre connexion, puis réessayez.',

  'count.tracks': '{n} titre|{n} titres', 'count.items': '{n} élément|{n} éléments', 'count.episodes': '{n} épisode|{n} épisodes',
  'count.followers': '{n} abonné|{n} abonnés',

  'genre.new': 'Nouveautés de la semaine',
  'g.hiphoprap': 'Hip-hop et rap', 'g.pop': 'Pop', 'g.electronic': 'Électro', 'g.rbsoul': 'R&B et soul', 'g.lofi': 'Lo-fi', 'g.world': 'Musiques du monde',
  'g.afrobeats': 'Afro', 'g.latin': 'Latino', 'g.house': 'House', 'g.techno': 'Techno', 'g.trap': 'Trap', 'g.rock': 'Rock', 'g.alternative': 'Alternatif',
  'g.jazz': 'Jazz', 'g.classical': 'Classique', 'g.ambient': 'Ambient', 'g.reggae': 'Reggae', 'g.dancehall': 'Dancehall', 'g.funk': 'Funk',
  'g.acoustic': 'Acoustique', 'g.folk': 'Folk', 'g.soundtrack': 'Musiques de films', 'g.drumbass': 'Drum & bass', 'g.dubstep': 'Dubstep',
  'g.metal': 'Metal', 'g.country': 'Country', 'g.blues': 'Blues', 'g.deephouse': 'Deep house', 'g.trance': 'Trance', 'g.disco': 'Disco',
  'g.kids': 'Enfants', 'g.experimental': 'Expérimental',

  'rt.news': 'Infos', 'rt.pop': 'Pop', 'rt.hits': 'Hits', 'rt.hiphop': 'Hip-hop', 'rt.rnb': 'R&B', 'rt.arabic': 'Arabe', 'rt.rai': 'Raï', 'rt.chaabi': 'Chaâbi',
  'rt.quran': 'Coran', 'rt.oldies': 'Années 60-90', 'rt.jazz': 'Jazz', 'rt.classical': 'Classique', 'rt.electronic': 'Électro', 'rt.dance': 'Dance',
  'rt.rock': 'Rock', 'rt.lounge': 'Lounge', 'rt.chillout': 'Chill', 'rt.reggae': 'Reggae', 'rt.latin': 'Latino', 'rt.african': 'Afrique',
  'rt.talk': 'Débats', 'rt.sport': 'Sport', 'rt.kids': 'Enfants', 'rt.soundtrack': 'Musiques de films',

  'pg.news': 'Actualités', 'pg.sports': 'Sport', 'pg.comedy': 'Humour', 'pg.crime': 'Faits divers', 'pg.society': 'Société', 'pg.history': 'Histoire',
  'pg.science': 'Sciences', 'pg.tech': 'Technologie', 'pg.business': 'Économie', 'pg.education': 'Éducation', 'pg.health': 'Santé et bien-être',
  'pg.arts': 'Arts', 'pg.music': 'Musique', 'pg.tv': 'Cinéma et séries', 'pg.kids': 'Enfants', 'pg.religion': 'Spiritualité',

  'settings.title': 'Réglages', 'settings.general': 'Général', 'settings.lang': 'Langue', 'settings.country': 'Pays des radios et podcasts',
  'settings.auto': 'Automatique', 'settings.about': 'À propos', 'settings.reset': "Réinitialiser l'app",
  'settings.resetText': 'Favoris, playlists et historique seront supprimés de cet appareil.',
  'settings.sources': 'Musique : Audius, où les artistes publient eux-mêmes leurs titres. Radios : Radio Browser. Podcasts : annuaire Apple Podcasts et flux des émissions. Tout est gratuit et légal ; vos favoris restent sur cet appareil.',
  'legal': 'Titres complets publiés par leurs artistes sur Audius · radios du monde entier · podcasts. Gratuit et légal.',

  'install.title': "Installer l'app", 'install.lead': 'Installez Flux Music sur votre écran d’accueil',
  'install.why': "Elle s'ouvre en plein écran et continue de jouer écran verrouillé, avec les commandes sur l'écran de verrouillage.",
  'install.s1': 'Touchez Partager', 'install.s1.ios': 'En bas de Safari. Sur les versions récentes, touchez d’abord ••• puis Partager.',
  'install.s1.other': 'Ouvrez le menu du navigateur.', 'install.s2': "Sur l'écran d'accueil", 'install.s2.text': "Choisissez « Sur l'écran d'accueil ».",
  'install.s3': 'Ajouter', 'install.s3.text': "L'icône Flux Music apparaît avec vos apps.", 'install.button': 'Installer', 'install.later': 'Plus tard',
  'install.note': "Ouvrez cette page dans Safari si l'option n'apparaît pas.",
};

const en = {
  'a.back': 'Back', 'a.cancel': 'Cancel', 'a.clear': 'Clear', 'a.close': 'Close', 'a.delete': 'Delete', 'a.fromStart': 'From the start',
  'a.like': 'Like', 'a.unlike': 'Unlike', 'a.follow': 'Follow', 'a.followArtist': 'Follow', 'a.following': 'Following',
  'a.loading': 'Loading', 'a.more': 'More options', 'a.ok': 'OK', 'a.play': 'Play', 'a.remove': 'Remove', 'a.save': 'Save',
  'a.seeAll': 'See all', 'a.shuffle': 'Shuffle',

  'tab.home': 'Home', 'tab.search': 'Search', 'tab.radio': 'Radio', 'tab.podcasts': 'Podcasts', 'tab.library': 'Library',
  'kind.track': 'Track', 'kind.radio': 'Live radio', 'kind.episode': 'Episode', 'kind.podcast': 'Podcast', 'kind.playlist': 'Playlist', 'kind.artist': 'Artist',

  'home.morning': 'Good morning', 'home.afternoon': 'Good afternoon', 'home.evening': 'Good evening', 'home.night': 'Good night',
  'home.trending': 'Trending now', 'home.radioCountry': 'Radio: {country}', 'home.news': 'Live news',
  'home.playlists': 'Featured playlists', 'home.podcasts': 'Popular podcasts', 'home.recent': 'Recently played',

  'browse.music': 'Music by genre', 'browse.radio': 'Radio by style', 'browse.podcasts': 'Podcasts by topic',
  'search.ph': 'Artists, songs, radio, podcasts', 'search.tracks': 'Songs', 'search.artists': 'Artists', 'search.radios': 'Radio',
  'search.podcasts': 'Podcasts', 'search.playlists': 'Playlists', 'search.none': 'No results', 'search.noneText': 'Nothing matches “{q}”.',

  'radio.categories': 'Styles', 'radio.stations': 'Radio: {country}', 'radio.world': 'Most played worldwide',
  'radio.none': 'No stations', 'radio.noneText': 'No station is available here right now.',

  'pod.mine': 'My shows', 'pod.top': 'Top {cat}', 'pod.none': 'No podcasts', 'pod.noEpisodes': 'No episodes available.',
  'pod.blocked': 'Episodes unavailable here', 'pod.blockedText': 'This podcast does not let web apps read its episode list.',
  'pod.openApple': 'Listen in Apple Podcasts',

  'lib.liked': 'Liked songs', 'lib.history': 'History', 'lib.radios': 'Favourite stations', 'lib.podcasts': 'Followed podcasts',
  'lib.artists': 'Followed artists', 'lib.playlists': 'Playlists', 'lib.newPlaylist': 'New playlist', 'lib.name': 'Name', 'lib.namePh': 'My playlist',
  'lib.rename': 'Rename', 'lib.deletePlaylist': 'Delete playlist', 'lib.noPlaylists': 'No playlists',
  'lib.noPlaylistsText': 'Create a playlist, then add songs with the ••• button.', 'lib.noLiked': 'No liked songs',
  'lib.noLikedText': 'Tap the heart on a song to find it here.', 'lib.emptySaved': 'Nothing yet',
  'lib.emptySavedText': 'Tap the heart or “Follow” to find your favourites here.', 'lib.clearHistory': 'Clear history',
  'list.empty': 'Empty list',

  'm.playNext': 'Play next', 'm.addQueue': 'Add to queue', 'm.addPlaylist': 'Add to playlist', 'm.artist': 'Go to artist',
  'm.podcast': 'Go to podcast', 'm.removeFromList': 'Remove from playlist', 'm.share': 'Share',

  'p.play': 'Play', 'p.pause': 'Pause', 'p.next': 'Next', 'p.prev': 'Previous', 'p.back': 'Back 15 seconds', 'p.fwd': 'Forward 30 seconds',
  'p.shuffle': 'Shuffle', 'p.repeat': 'Repeat', 'p.seek': 'Position', 'p.live': 'Live', 'p.open': 'Open player', 'p.close': 'Minimise',
  'p.nowPlaying': 'Now playing', 'p.queue': 'Queue', 'p.upNext': 'Up next', 'p.queueEmpty': 'Nothing up next',
  'p.sleep': 'Sleep timer', 'p.sleepLeft': 'Stops in {n} min', 'p.sleepEnd': 'End of track', 'p.sleepOff': 'Turn off timer',
  'p.min': '{n} minutes', 'p.speed': 'Playback speed',

  'toast.liked': 'Added to your favourites', 'toast.unliked': 'Removed from your favourites', 'toast.next': 'Will play next', 'toast.queued': 'Added to queue',
  'toast.autoplay': 'Autoplay: similar songs', 'toast.resumed': 'Resumed at {time}', 'toast.sleep': 'Stops in {n} minutes',
  'toast.slept': 'Timer ended: playback stopped', 'toast.shuffleOn': 'Shuffle on', 'toast.shuffleOff': 'Shuffle off',
  'toast.repeat.off': 'Repeat off', 'toast.repeat.all': 'Repeat list', 'toast.repeat.one': 'Repeat song',
  'toast.addedTo': 'Added to “{name}”', 'toast.already': 'Already in the playlist', 'toast.created': 'Playlist created', 'toast.removed': 'Removed',
  'toast.copied': 'Link copied', 'toast.copyFailed': 'Could not copy',

  'err.radio': 'This station is not answering right now.', 'err.track': 'Cannot play, skipping to the next one.',
  'e.load': 'Could not load. Tap to try again.', 'e.loadText': 'Check your connection, then try again.',

  'count.tracks': '{n} song|{n} songs', 'count.items': '{n} item|{n} items', 'count.episodes': '{n} episode|{n} episodes',
  'count.followers': '{n} follower|{n} followers',

  'genre.new': 'New this week',
  'g.hiphoprap': 'Hip-hop & rap', 'g.pop': 'Pop', 'g.electronic': 'Electronic', 'g.rbsoul': 'R&B & soul', 'g.lofi': 'Lo-fi', 'g.world': 'World music',
  'g.afrobeats': 'Afro', 'g.latin': 'Latin', 'g.house': 'House', 'g.techno': 'Techno', 'g.trap': 'Trap', 'g.rock': 'Rock', 'g.alternative': 'Alternative',
  'g.jazz': 'Jazz', 'g.classical': 'Classical', 'g.ambient': 'Ambient', 'g.reggae': 'Reggae', 'g.dancehall': 'Dancehall', 'g.funk': 'Funk',
  'g.acoustic': 'Acoustic', 'g.folk': 'Folk', 'g.soundtrack': 'Soundtracks', 'g.drumbass': 'Drum & bass', 'g.dubstep': 'Dubstep',
  'g.metal': 'Metal', 'g.country': 'Country', 'g.blues': 'Blues', 'g.deephouse': 'Deep house', 'g.trance': 'Trance', 'g.disco': 'Disco',
  'g.kids': 'Kids', 'g.experimental': 'Experimental',

  'rt.news': 'News', 'rt.pop': 'Pop', 'rt.hits': 'Hits', 'rt.hiphop': 'Hip-hop', 'rt.rnb': 'R&B', 'rt.arabic': 'Arabic', 'rt.rai': 'Raï', 'rt.chaabi': 'Chaabi',
  'rt.quran': 'Quran', 'rt.oldies': 'Oldies', 'rt.jazz': 'Jazz', 'rt.classical': 'Classical', 'rt.electronic': 'Electronic', 'rt.dance': 'Dance',
  'rt.rock': 'Rock', 'rt.lounge': 'Lounge', 'rt.chillout': 'Chill', 'rt.reggae': 'Reggae', 'rt.latin': 'Latin', 'rt.african': 'Africa',
  'rt.talk': 'Talk', 'rt.sport': 'Sport', 'rt.kids': 'Kids', 'rt.soundtrack': 'Soundtracks',

  'pg.news': 'News', 'pg.sports': 'Sports', 'pg.comedy': 'Comedy', 'pg.crime': 'True crime', 'pg.society': 'Society', 'pg.history': 'History',
  'pg.science': 'Science', 'pg.tech': 'Technology', 'pg.business': 'Business', 'pg.education': 'Education', 'pg.health': 'Health & fitness',
  'pg.arts': 'Arts', 'pg.music': 'Music', 'pg.tv': 'TV & film', 'pg.kids': 'Kids', 'pg.religion': 'Spirituality',

  'settings.title': 'Settings', 'settings.general': 'General', 'settings.lang': 'Language', 'settings.country': 'Country for radio and podcasts',
  'settings.auto': 'Automatic', 'settings.about': 'About', 'settings.reset': 'Reset the app',
  'settings.resetText': 'Favourites, playlists and history will be deleted from this device.',
  'settings.sources': 'Music: Audius, where artists publish their own songs. Radio: Radio Browser. Podcasts: the Apple Podcasts directory and each show’s feed. Everything is free and legal; your favourites stay on this device.',
  'legal': 'Full songs published by their artists on Audius · radio from around the world · podcasts. Free and legal.',

  'install.title': 'Install the app', 'install.lead': 'Install Flux Music on your Home Screen',
  'install.why': 'It opens full screen and keeps playing with the screen locked, with controls on the Lock Screen.',
  'install.s1': 'Tap Share', 'install.s1.ios': 'At the bottom of Safari. On recent versions, tap ••• first, then Share.',
  'install.s1.other': 'Open the browser menu.', 'install.s2': 'Add to Home Screen', 'install.s2.text': 'Choose “Add to Home Screen”.',
  'install.s3': 'Add', 'install.s3.text': 'The Flux Music icon appears with your apps.', 'install.button': 'Install', 'install.later': 'Later',
  'install.note': 'Open this page in Safari if the option is missing.',
};

const ar = {
  'a.back': 'رجوع', 'a.cancel': 'إلغاء', 'a.clear': 'مسح', 'a.close': 'إغلاق', 'a.delete': 'حذف', 'a.fromStart': 'من البداية',
  'a.like': 'إعجاب', 'a.unlike': 'إلغاء الإعجاب', 'a.follow': 'اشتراك', 'a.followArtist': 'متابعة', 'a.following': 'مشترك',
  'a.loading': 'جارٍ التحميل', 'a.more': 'خيارات أخرى', 'a.ok': 'موافق', 'a.play': 'تشغيل', 'a.remove': 'إزالة', 'a.save': 'حفظ',
  'a.seeAll': 'عرض الكل', 'a.shuffle': 'عشوائي',

  'tab.home': 'الرئيسية', 'tab.search': 'بحث', 'tab.radio': 'راديو', 'tab.podcasts': 'بودكاست', 'tab.library': 'مكتبتي',
  'kind.track': 'أغنية', 'kind.radio': 'راديو مباشر', 'kind.episode': 'حلقة', 'kind.podcast': 'بودكاست', 'kind.playlist': 'قائمة تشغيل', 'kind.artist': 'فنان',

  'home.morning': 'صباح الخير', 'home.afternoon': 'مساء الخير', 'home.evening': 'مساء الخير', 'home.night': 'تصبح على خير',
  'home.trending': 'الرائج الآن', 'home.radioCountry': 'إذاعات: {country}', 'home.news': 'أخبار مباشرة',
  'home.playlists': 'قوائم مختارة', 'home.podcasts': 'بودكاست شائع', 'home.recent': 'استمعت مؤخرًا',

  'browse.music': 'الموسيقى حسب النوع', 'browse.radio': 'الإذاعات حسب الأسلوب', 'browse.podcasts': 'البودكاست حسب الموضوع',
  'search.ph': 'فنانون، أغانٍ، إذاعات، بودكاست', 'search.tracks': 'أغانٍ', 'search.artists': 'فنانون', 'search.radios': 'إذاعات',
  'search.podcasts': 'بودكاست', 'search.playlists': 'قوائم تشغيل', 'search.none': 'لا توجد نتائج', 'search.noneText': 'لا شيء يطابق «{q}».',

  'radio.categories': 'أساليب', 'radio.stations': 'إذاعات: {country}', 'radio.world': 'الأكثر استماعًا في العالم',
  'radio.none': 'لا توجد إذاعات', 'radio.noneText': 'لا توجد إذاعة متاحة هنا حاليًا.',

  'pod.mine': 'اشتراكاتي', 'pod.top': 'الأفضل: {cat}', 'pod.none': 'لا يوجد بودكاست', 'pod.noEpisodes': 'لا توجد حلقات متاحة.',
  'pod.blocked': 'الحلقات غير متاحة هنا', 'pod.blockedText': 'هذا البودكاست لا يسمح لتطبيقات الويب بقراءة قائمة حلقاته.',
  'pod.openApple': 'الاستماع في Apple Podcasts',

  'lib.liked': 'الأغاني المفضلة', 'lib.history': 'السجل', 'lib.radios': 'الإذاعات المفضلة', 'lib.podcasts': 'البودكاست المتابَع',
  'lib.artists': 'الفنانون المتابَعون', 'lib.playlists': 'قوائم التشغيل', 'lib.newPlaylist': 'قائمة جديدة', 'lib.name': 'الاسم', 'lib.namePh': 'قائمتي',
  'lib.rename': 'إعادة التسمية', 'lib.deletePlaylist': 'حذف القائمة', 'lib.noPlaylists': 'لا توجد قوائم',
  'lib.noPlaylistsText': 'أنشئ قائمة ثم أضف إليها أغاني بالزر •••.', 'lib.noLiked': 'لا توجد أغانٍ مفضلة',
  'lib.noLikedText': 'اضغط على القلب في أي أغنية لتجدها هنا.', 'lib.emptySaved': 'لا شيء بعد',
  'lib.emptySavedText': 'اضغط على القلب أو «اشتراك» لتجد مفضلاتك هنا.', 'lib.clearHistory': 'مسح السجل',
  'list.empty': 'قائمة فارغة',

  'm.playNext': 'تشغيل التالي', 'm.addQueue': 'إضافة إلى قائمة الانتظار', 'm.addPlaylist': 'إضافة إلى قائمة تشغيل', 'm.artist': 'عرض الفنان',
  'm.podcast': 'عرض البودكاست', 'm.removeFromList': 'إزالة من القائمة', 'm.share': 'مشاركة',

  'p.play': 'تشغيل', 'p.pause': 'إيقاف مؤقت', 'p.next': 'التالي', 'p.prev': 'السابق', 'p.back': 'رجوع 15 ثانية', 'p.fwd': 'تقديم 30 ثانية',
  'p.shuffle': 'عشوائي', 'p.repeat': 'تكرار', 'p.seek': 'الموضع', 'p.live': 'مباشر', 'p.open': 'فتح المشغّل', 'p.close': 'تصغير',
  'p.nowPlaying': 'يُشغَّل الآن', 'p.queue': 'قائمة الانتظار', 'p.upNext': 'التالي', 'p.queueEmpty': 'لا شيء بعد هذا',
  'p.sleep': 'مؤقت النوم', 'p.sleepLeft': 'يتوقف بعد {n} د', 'p.sleepEnd': 'عند نهاية الأغنية', 'p.sleepOff': 'إيقاف المؤقت',
  'p.min': '{n} دقيقة', 'p.speed': 'سرعة التشغيل',

  'toast.liked': 'أُضيف إلى المفضلة', 'toast.unliked': 'أُزيل من المفضلة', 'toast.next': 'سيُشغَّل بعد الحالي', 'toast.queued': 'أُضيف إلى قائمة الانتظار',
  'toast.autoplay': 'تشغيل تلقائي: أغانٍ مشابهة', 'toast.resumed': 'المتابعة من {time}', 'toast.sleep': 'يتوقف بعد {n} دقيقة',
  'toast.slept': 'انتهى المؤقت: توقف التشغيل', 'toast.shuffleOn': 'التشغيل العشوائي مفعّل', 'toast.shuffleOff': 'التشغيل العشوائي معطّل',
  'toast.repeat.off': 'التكرار معطّل', 'toast.repeat.all': 'تكرار القائمة', 'toast.repeat.one': 'تكرار الأغنية',
  'toast.addedTo': 'أُضيف إلى «{name}»', 'toast.already': 'موجود في القائمة', 'toast.created': 'تم إنشاء القائمة', 'toast.removed': 'تمت الإزالة',
  'toast.copied': 'تم نسخ الرابط', 'toast.copyFailed': 'تعذّر النسخ',

  'err.radio': 'هذه الإذاعة لا تستجيب حاليًا.', 'err.track': 'تعذّر التشغيل، الانتقال إلى التالي.',
  'e.load': 'تعذّر التحميل. اضغط لإعادة المحاولة.', 'e.loadText': 'تحقق من اتصالك ثم أعد المحاولة.',

  'count.tracks': '{n} أغنية', 'count.items': '{n} عنصر', 'count.episodes': '{n} حلقة', 'count.followers': '{n} متابع',

  'genre.new': 'جديد هذا الأسبوع',
  'g.hiphoprap': 'هيب هوب وراب', 'g.pop': 'بوب', 'g.electronic': 'إلكترو', 'g.rbsoul': 'آر أند بي وسول', 'g.lofi': 'لو-فاي', 'g.world': 'موسيقى العالم',
  'g.afrobeats': 'أفرو', 'g.latin': 'لاتيني', 'g.house': 'هاوس', 'g.techno': 'تكنو', 'g.trap': 'تراب', 'g.rock': 'روك', 'g.alternative': 'بديل',
  'g.jazz': 'جاز', 'g.classical': 'كلاسيكي', 'g.ambient': 'أمبيانت', 'g.reggae': 'ريغي', 'g.dancehall': 'دانسهول', 'g.funk': 'فانك',
  'g.acoustic': 'أكوستيك', 'g.folk': 'فولك', 'g.soundtrack': 'موسيقى أفلام', 'g.drumbass': 'درام أند بيس', 'g.dubstep': 'دبستيب',
  'g.metal': 'ميتال', 'g.country': 'كانتري', 'g.blues': 'بلوز', 'g.deephouse': 'ديب هاوس', 'g.trance': 'ترانس', 'g.disco': 'ديسكو',
  'g.kids': 'أطفال', 'g.experimental': 'تجريبي',

  'rt.news': 'أخبار', 'rt.pop': 'بوب', 'rt.hits': 'أغانٍ رائجة', 'rt.hiphop': 'هيب هوب', 'rt.rnb': 'آر أند بي', 'rt.arabic': 'عربي', 'rt.rai': 'راي', 'rt.chaabi': 'شعبي',
  'rt.quran': 'قرآن', 'rt.oldies': 'أغانٍ قديمة', 'rt.jazz': 'جاز', 'rt.classical': 'كلاسيكي', 'rt.electronic': 'إلكترو', 'rt.dance': 'دانس',
  'rt.rock': 'روك', 'rt.lounge': 'لاونج', 'rt.chillout': 'هادئ', 'rt.reggae': 'ريغي', 'rt.latin': 'لاتيني', 'rt.african': 'إفريقيا',
  'rt.talk': 'حوارات', 'rt.sport': 'رياضة', 'rt.kids': 'أطفال', 'rt.soundtrack': 'موسيقى أفلام',

  'pg.news': 'أخبار', 'pg.sports': 'رياضة', 'pg.comedy': 'كوميديا', 'pg.crime': 'جرائم حقيقية', 'pg.society': 'مجتمع', 'pg.history': 'تاريخ',
  'pg.science': 'علوم', 'pg.tech': 'تقنية', 'pg.business': 'اقتصاد', 'pg.education': 'تعليم', 'pg.health': 'صحة ولياقة',
  'pg.arts': 'فنون', 'pg.music': 'موسيقى', 'pg.tv': 'سينما ومسلسلات', 'pg.kids': 'أطفال', 'pg.religion': 'روحانيات',

  'settings.title': 'الإعدادات', 'settings.general': 'عام', 'settings.lang': 'اللغة', 'settings.country': 'بلد الإذاعات والبودكاست',
  'settings.auto': 'تلقائي', 'settings.about': 'حول التطبيق', 'settings.reset': 'إعادة ضبط التطبيق',
  'settings.resetText': 'ستُحذف المفضلة والقوائم والسجل من هذا الجهاز.',
  'settings.sources': 'الموسيقى: Audius حيث ينشر الفنانون أغانيهم بأنفسهم. الإذاعات: Radio Browser. البودكاست: دليل Apple Podcasts وخلاصات البرامج. كل شيء مجاني وقانوني، ومفضلتك تبقى على هذا الجهاز.',
  'legal': 'أغانٍ كاملة ينشرها أصحابها على Audius · إذاعات من العالم · بودكاست. مجاني وقانوني.',

  'install.title': 'تثبيت التطبيق', 'install.lead': 'ثبّت Flux Music على الشاشة الرئيسية',
  'install.why': 'يُفتح بملء الشاشة ويواصل التشغيل والشاشة مقفلة، مع أزرار التحكم على شاشة القفل.',
  'install.s1': 'اضغط «مشاركة»', 'install.s1.ios': 'في أسفل Safari. في الإصدارات الحديثة اضغط أولًا ••• ثم «مشاركة».',
  'install.s1.other': 'افتح قائمة المتصفح.', 'install.s2': 'إضافة إلى الشاشة الرئيسية', 'install.s2.text': 'اختر «إضافة إلى الشاشة الرئيسية».',
  'install.s3': 'إضافة', 'install.s3.text': 'تظهر أيقونة Flux Music بين تطبيقاتك.', 'install.button': 'تثبيت', 'install.later': 'لاحقًا',
  'install.note': 'افتح هذه الصفحة في Safari إن لم يظهر الخيار.',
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
