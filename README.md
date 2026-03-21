# Honda Civic MB3 Turbo Simulator

Kleine statische webapp die een concept-simulatie toont voor een Honda Civic D15Z8 MB3 uit 1998 met:

- kleine Garrett turbo
- 0,5 bar boost
- intercooler
- Haltech ECU dyno tune
- route Den Bosch → Innsbruck
- berekening van verbruik, vermogensvraag en kracht op 10% helling
- 1:1 3D conceptweergave in Three.js

## Waarom deze stack?

- **Beste applicatie:** een browsergebaseerde Three.js-app voor directe interactieve visualisatie.
- **Beste taal:** JavaScript, omdat rendering, UI en simulatie in één omgeving samenkomen.
- **Beste modelleerworkflow:** maak de definitieve 1-op-1 auto in Blender en exporteer daarna naar GLB voor gebruik in de webapp.

## Starten

Open `index.html` direct in een browser, of serve de map lokaal:

```bash
python3 -m http.server 8000
```

Ga daarna naar `http://localhost:8000`.

## Simulatie-aannames

Deze demo gebruikt een vereenvoudigd model met vaste aannames:

- motor output geschat op circa **155 pk / 190 Nm**
- wielvermogen geschat met **15% drivetrain loss**
- routeafstand geschat op **858 km**
- verbruiksmodel op basis van snelheid + boostbelasting
- hellingsmodel met luchtweerstand, rolweerstand en zwaartekrachtcomponent

Voor een engineering-grade simulatie kun je later nog toevoegen:

1. echte GPS/hoogteprofielen van de route
2. versnellingen en overbrengingen per gear
3. compressor map van de gekozen Garrett turbo
4. AFR, IAT, EGT en knock-marges uit de dyno tune
5. nauwkeurig 3D model uit scans of OEM CAD/data
