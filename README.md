# Kugelwerk

Eine Android-App für Kinder mit GraviTrax-Kugelbahnen: eigene Sets anklicken, neue Bahnen erfinden lassen, in 3D ansehen und Schritt für Schritt nachbauen. Dazu eine Werkstatt für 3D-Druckteile.

Privates Fan-Projekt, nicht von Ravensburger. GraviTrax ist eine Marke von Ravensburger.

## Auf dem Tablet installieren

1. Auf dem Tablet rechts unter **Releases** die neueste Version öffnen und `kugelwerk.apk` antippen.
2. Android fragt, ob der Browser Apps installieren darf. Erlauben, dann installieren.
3. App öffnen, „Meine Teile“ antippen und die vorhandenen Sets auswählen.

Danach erneuert sich die App selbst. Beim ersten Mal muss man auf dem Tablet erlauben, dass sie Apps installieren darf. Von Hand geht es genauso: einfach darüber installieren. Teile und Bahnen bleiben dabei erhalten, solange beide Versionen mit demselben festen Schlüssel gebaut sind (siehe unten).

## Selbst bauen

```
npm ci
npm test
npm run build
```

Die APK baut GitHub bei jeder Änderung auf `main`. Für Updates ohne Deinstallieren braucht das Repository das Secret `KEYSTORE_B64` mit dem Signierschlüssel.

## Herkunft

Set-Inhalte, Teiledaten, 3D-Modelle und 3D-Ansicht stammen aus [Murmelbahn](https://github.com/lfrancke/murmelbahn) von Lars Francke, Apache-Lizenz 2.0. Siehe `NOTICE` und `LICENSE`.
