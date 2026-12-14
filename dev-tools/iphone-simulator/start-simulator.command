#!/bin/zsh
# iPhone Simulator for Mac: starts the local server and opens the simulator window.
# Double-click this file in Finder, or run it from a terminal. Extra options are passed to server.js (for example --browser).
cd "${0:A:h}/../.." || exit 1
node dev-tools/iphone-simulator/server.js "$@" || read -k1 "?Ошибка запуска. Нажми любую клавишу…"
