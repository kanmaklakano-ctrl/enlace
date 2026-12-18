// Classic script loaded before the app: if the modules fail to load (a broken
// update, a network cut mid-launch), show a message instead of an endless splash.
setTimeout(function () {
  var splash = document.getElementById('splash');
  if (splash && !splash.classList.contains('hide')) splash.classList.add('failed');
}, 9000);
