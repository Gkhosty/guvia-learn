"""Parcours de bout en bout. Prérequis : `npm run build`, `npm start` dans un terminal, puis `npm run test:e2e`."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get('BASE_URL', 'http://localhost:3000')
SHOTS = Path(__file__).parent / 'captures'
SHOTS.mkdir(exist_ok=True)
ROUTES = ['/', '/frappe', '/dictee', '/revision', '/vocabulaire', '/grammaire', '/bibliotheque', '/bibliotheque/ch2',
          '/bibliotheque/a2-m1-s1', '/bibliotheque/b1-m2-s3', '/tableau-de-bord', '/historique', '/couverture', '/a-propos', '/parametres', '/entrainement', '/confidentialite', '/accessibilite', '/civique', '/civique/1', '/civique/examen']
VIEWPORTS = {'ordinateur': (1366, 850, False), 'tablette': (820, 1180, True), 'mobile': (390, 844, True), 'mobile-paysage': (844, 390, True)}
results = []


def diagnostic(page):
    """Écran et réponses réellement enregistrées, pour comprendre un échec qui ne se reproduit pas en local."""
    stored = page.evaluate("""() => new Promise((resolve) => {
        const open = indexedDB.open('fr-b2', 1);
        open.onsuccess = () => {
            const all = open.result.transaction('attempts').objectStore('attempts').getAll();
            all.onsuccess = () => resolve(all.result.map((a) => [a.mode, a.correct, a.itemId]));
        };
    })""")
    return f"écran={page.locator('main').inner_text()[:300]!r} réponses={stored}"


def vu(locator):
    """Attend l'affichage (un contrôle immédiat échoue au hasard sur une machine lente)."""
    try:
        expect(locator).to_be_visible()
        return True
    except AssertionError:
        return False

def check(name, ok, detail=''):
    results.append(ok)
    print(('OK   ' if ok else 'ÉCHEC'), name, detail)

with sync_playwright() as p:
    browser = p.chromium.launch()
    for device, (w, h, touch) in VIEWPORTS.items():
        context = browser.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, locale='fr-FR')
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
        overflow = []
        for route in ROUTES:
            page.goto(BASE + route)
            expect(page.locator('h1')).to_be_visible()
            if page.evaluate('document.documentElement.scrollWidth > window.innerWidth + 1'):
                overflow.append(route)
        check(f'{device} : {len(ROUTES)} pages sans débordement horizontal', not overflow, str(overflow))
        check(f'{device} : aucune erreur console', not errors, str(errors[:3]))
        for route, name in [('/', 'accueil'), ('/frappe', 'frappe')]:
            page.goto(BASE + route)
            expect(page.locator('h1')).to_be_visible()
            page.screenshot(path=SHOTS / f'{device}-{name}.png')
            if route == '/frappe' and touch:
                field = page.get_by_label('Recopie la phrase')
                field.focus()
                page.wait_for_timeout(600)
                zone = field.bounding_box()
                check(f'{device} : zone de frappe visible à la saisie', zone['y'] >= 0 and zone['y'] + zone['height'] <= h, str(zone))
                page.screenshot(path=SHOTS / f'{device}-saisie.png')
        context.close()

    context = browser.new_context(viewport={'width': 1366, 'height': 850}, locale='fr-FR', accept_downloads=True)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))

    # Frappe : une faute corrigée reste comptée, la phrase suivante apparaît.
    page.goto(BASE + '/frappe')
    page.get_by_role('button', name='Sans limite').click()
    expect(page.get_by_role('button', name='Sans limite')).to_have_attribute('aria-pressed', 'true')
    page.wait_for_timeout(500)  # le changement de durée tire une nouvelle phrase
    target = page.get_by_test_id('cible').text_content()
    box = page.get_by_label('Recopie la phrase')
    box.press_sequentially('#')
    box.press('Backspace')
    box.press_sequentially(target, delay=15)
    expect(page.get_by_test_id('cible')).not_to_have_text(target)
    page.wait_for_timeout(1200)
    page.get_by_role('button', name='Terminer').click()
    status = page.get_by_role('status').filter(has_text='Séance enregistrée')
    expect(status).to_be_visible()
    check('frappe : séance terminée', True, status.locator('p').text_content())
    erreurs = page.locator('.card', has_text='Erreurs').first.locator('p').nth(1).text_content()
    check('frappe : faute corrigée comptée', erreurs == '1', erreurs)

    # Frappe chronométrée : arrêt automatique à 30 s.
    page.get_by_role('button', name='30 s').click()
    page.get_by_label('Recopie la phrase').press_sequentially('a')
    expect(page.get_by_text('Séance enregistrée')).to_be_visible(timeout=35000)
    check('frappe : arrêt automatique à 30 s', True)

    # Grammaire : erreur puis correction.
    page.goto(BASE + '/grammaire')
    page.get_by_role('button', name='2.1 Les temps du passé').click()
    page.get_by_label('Réponse 1').fill('pleuvait')
    page.get_by_label('Réponse 2').fill('suis sorti')
    page.get_by_role('button', name='Valider').click()
    check('grammaire : bonne réponse reconnue', vu(page.get_by_text('✅ Correct')))
    page.get_by_role('button', name='Suivant').click()
    page.get_by_label('Réponse 1').fill('sommes arrivé')
    page.get_by_label('Réponse 2').fill('avait commencé')
    page.get_by_role('button', name='Valider').click()
    check('grammaire : erreur détaillée', vu(page.get_by_text('Mot oublié')))

    # Dictée : la phrase ne doit pas apparaître avant validation.
    page.goto(BASE + '/dictee')
    area = page.get_by_label('Écris ce que tu entends')
    check('dictée : réponse non révélée', page.get_by_text('Réponse correcte').count() == 0)
    area.fill('test')
    area.press('Enter')
    expect(page.get_by_text('Réponse correcte')).to_be_visible()
    check('dictée : correction affichée', True)

    # Vocabulaire.
    page.goto(BASE + '/vocabulaire')
    page.get_by_role('button', name='Exercices').click()
    page.get_by_role('button', name='Reconnaître').click()
    page.locator('form .grid button').first.click()
    check('vocabulaire : QCM corrigé', vu(page.locator('form [role=status]')))

    # Persistance, révision, historique, sauvegarde.
    page.goto(BASE + '/revision')
    page.get_by_role('button', name='Mes erreurs').click()
    start = page.get_by_role('button', name='Commencer')
    proposed = vu(start)
    check('révision : les erreurs sont proposées', proposed, start.text_content() if proposed else diagnostic(page))
    page.reload()
    page.goto(BASE + '/historique')
    expect(page.locator('h1')).to_be_visible()
    count = page.locator('main li').count()
    check('historique : séances conservées après rechargement', count >= 4, str(count))
    page.goto(BASE + '/parametres')
    with page.expect_download() as info:
        page.get_by_role('button', name='Exporter').click()
    backup = SHOTS / 'sauvegarde.json'
    info.value.save_as(backup)
    page.once('dialog', lambda d: d.accept())
    page.get_by_role('button', name='Effacer ma progression').click()
    expect(page.get_by_text('Progression effacée.')).to_be_visible()
    page.locator('input[type=file]').set_input_files(backup)
    expect(page.get_by_text('Sauvegarde fusionnée')).to_be_visible()
    page.goto(BASE + '/historique')
    expect(page.locator('h1')).to_be_visible()
    restored = page.locator('main li').count()
    check('sauvegarde : restauration après effacement', restored == count, f'{restored}/{count}')

    fresh = browser.new_context().new_page()
    fresh.goto(BASE + '/parametres')
    fresh.locator('input[type=file]').set_input_files(backup)
    expect(fresh.get_by_text('Sauvegarde fusionnée')).to_be_visible()
    fresh.goto(BASE + '/historique')
    expect(fresh.locator('h1')).to_be_visible()
    check('sauvegarde : restauration sur un autre appareil', fresh.locator('main li').count() == count)

    page.goto(BASE + '/parametres')
    page.get_by_role('button', name='Sombre').click()
    page.goto(BASE + '/')
    expect(page.locator('h1')).to_be_visible()
    check('thème sombre conservé', page.evaluate("document.documentElement.classList.contains('dark')"))
    page.screenshot(path=SHOTS / 'ordinateur-sombre.png', full_page=True)
    check('parcours : aucune erreur JavaScript', not errors, str(errors[:3]))

    # ---------- Données B2 enregistrées par la version précédente, puis niveaux A2/B1 ----------
    context = browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, locale='fr-FR')
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(BASE + '/a-propos')
    expect(page.locator('h1')).to_be_visible()
    page.evaluate("""() => new Promise((resolve) => {
        localStorage.setItem('fr-b2-settings', JSON.stringify({ theme: 'clair', rate: 0.9, voice: '', device: 'auto', syncKey: '' }));
        const open = indexedDB.open('fr-b2', 1);
        open.onsuccess = () => {
            const t = open.result.transaction(['attempts', 'sessions'], 'readwrite');
            t.objectStore('attempts').put({ id: 'ancien-1', ts: Date.now() - 1000, itemId: 'frappe-simples', mode: 'vocabulaire', correct: false, given: 'a', expected: 'b', errors: ['orthographe'] });
            t.objectStore('sessions').put({ id: 'ancienne-seance', ts: Date.now() - 1000, mode: 'dictee', durationMs: 5000, device: 'tactile', wpm: null, accuracy: 50, wordsCorrect: 1, errorCount: 1 });
            t.oncomplete = resolve;
        };
    })""")
    page.goto(BASE + '/')
    expect(page.locator('h1')).to_have_text('Guvia Learn')
    check('ancienne séance affichée en B2', vu(page.get_by_role('button', name='Reprendre : B2 · Dictée')))
    check('C1 et C2 « Bientôt disponible » et désactivés', page.get_by_text('Bientôt disponible').count() == 2
          and page.get_by_role('button', name='C1').is_disabled() and page.get_by_role('button', name='C2').is_disabled())
    check('accueil : logo chargé', page.get_by_alt_text('Logo Guvia').evaluate('i => i.complete && i.naturalWidth > 0'))

    def switch(level):
        page.get_by_role('group', name='Niveau CECRL').get_by_role('button', name=level).click()

    page.goto(BASE + '/grammaire')
    switch('A2')
    page.get_by_role('button', name='S1 · Les verbes pronominaux au présent').click()
    check('A2 : règle et source affichées', vu(page.get_by_text('A2-M1 p.').first))
    page.get_by_role('button', name='Vrai', exact=True).click()
    check('A2 : Vrai/Faux corrigé', vu(page.get_by_text('✅ Correct')))
    for _ in range(4):
        page.get_by_role('button', name='Suivant').click()
        if page.locator('form, .card').get_by_role('button', name='me lève', exact=True).count():
            break
        page.get_by_role('button', name='Vrai', exact=True).click()
    page.get_by_role('button', name='lève', exact=True).click()
    check('A2 : mauvais choix signalé', vu(page.get_by_text('La bonne réponse : me lève')))

    switch('B1')
    page.get_by_role('button', name='S1 · Passé composé ou imparfait ?').click()
    check('B1 : texte à lire affiché', vu(page.get_by_text('MON PREMIER JOUR EN FRANCE').first))
    page.get_by_role('button', name='Faux', exact=True).click()
    check('B1 : Vrai/Faux corrigé', vu(page.get_by_text('✅ Correct')))

    for level in ['A2', 'B1']:
        switch(level)
        page.goto(BASE + '/dictee')
        page.get_by_role('button', name='Paragraphes').click()
        expect(page.get_by_role('button', name='Paragraphes')).to_have_attribute('aria-pressed', 'true')
        page.wait_for_timeout(500)  # la carte de l'ancienne longueur est remplacée
        page.get_by_label('Écris ce que tu entends').fill('test')
        page.get_by_label('Écris ce que tu entends').press('Enter')
        check(f'{level} : dictée de paragraphe corrigée', vu(page.get_by_text('Réponse correcte')))
        page.goto(BASE + '/vocabulaire')
        page.get_by_role('button', name='Exercices').click()
        page.get_by_role('button', name='Reconnaître').click()
        page.locator('form .grid button').first.click()
        check(f'{level} : vocabulaire corrigé', vu(page.locator('form [role=status]')))
        page.goto(BASE + '/frappe')
        for kind in ['Mots simples', 'Mots complexes', 'Phrases courtes', 'Phrases longues', 'Paragraphes']:
            page.get_by_role('button', name=kind).click()
            expect(page.get_by_test_id('cible')).not_to_be_empty()
        page.get_by_role('button', name='Sans limite').click()
        page.get_by_role('button', name='Mots simples').click()
        page.get_by_label('Recopie la phrase').press_sequentially('ab')
        page.get_by_role('button', name='Terminer').click()
        check(f'{level} : frappe enregistrée', vu(page.get_by_text('Séance enregistrée')))

    page.goto(BASE + '/tableau-de-bord')
    scope = page.get_by_role('group', name='Niveau affiché')
    def stat(label):
        return page.locator('.card', has=page.get_by_text(label, exact=True)).last.locator('p').nth(1).text_content()
    scope.get_by_role('button', name='B2').click()
    b2_sessions = stat('Séances')
    check('indépendance : B2 ne contient que l’ancienne séance', b2_sessions == '1', b2_sessions)
    scope.get_by_role('button', name='A2').click()
    check('A2 : séances comptées à part', int(stat('Séances')) >= 3, stat('Séances'))
    switch('B2')
    page.goto(BASE + '/bibliotheque')
    check('retour B2 : bibliothèque B2', page.locator('h1').text_content() == 'Bibliothèque B2')
    page.goto(BASE + '/')
    page.screenshot(path=SHOTS / 'mobile-accueil-niveaux.png', full_page=True)
    check('niveaux : aucune erreur JavaScript', not errors, str(errors[:3]))
    # ---------- Lot 1 : niveau des leçons, titres, 404, clavier, séance abîmée ----------
    context = browser.new_context(viewport={'width': 1366, 'height': 850}, locale='fr-FR')
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    levels = page.get_by_role('group', name='Niveau CECRL')

    page.goto(BASE + '/bibliotheque/a2-m1-s1')
    expect(levels.get_by_role('button', name='A2')).to_have_attribute('aria-pressed', 'true')
    check('leçon A2 : niveau A2 sélectionné', True)
    check('leçon : titre d’onglet propre', page.title().startswith('Séance 1'), page.title())
    levels.get_by_role('button', name='B1').click()
    expect(page.get_by_role('heading', level=1)).to_have_text('Bibliothèque B1')
    check('leçon : changer de niveau reste possible', True)
    check('titre Bibliothèque', page.title() == 'Bibliothèque · Guvia Learn', page.title())

    response = page.goto(BASE + '/nexiste-pas')
    expect(page.get_by_role('heading', name='Page introuvable')).to_be_visible()
    check('404 en français', response.status == 404)
    errors.clear()

    page.goto(BASE + '/parametres')
    check('paramètres : plus de synchronisation', page.get_by_text('Synchronis').count() == 0)
    check('titre Paramètres', page.title() == 'Paramètres · Guvia Learn', page.title())

    page.goto(BASE + '/dictee')
    area = page.get_by_label('Écris ce que tu entends')
    area.fill('t')
    area.press('Tab')
    page.keyboard.press('ArrowRight')
    page.keyboard.press('Enter')
    expect(area).to_have_value('tè')
    check('accents utilisables au clavier', area.evaluate('e => e === document.activeElement'))

    page.goto(BASE + '/')
    expect(page.locator('h1')).to_be_visible()
    page.keyboard.press('Tab')
    check('lien « Aller au contenu » en premier', page.evaluate("document.activeElement.textContent") == 'Aller au contenu')

    page.evaluate("""() => {
        localStorage.setItem('fr-b2-serie-grammaire', '{abime');
        localStorage.setItem('fr-b2-settings', JSON.stringify({ syncKey: 'secret', theme: 'clair' }));
    }""")
    page.reload()
    expect(page.locator('h1')).to_be_visible()
    page.wait_for_timeout(500)
    check('séance abîmée : aucune alerte', page.locator('main [role=alert]').count() == 0)
    check('séance abîmée : entrée supprimée', page.evaluate("localStorage.getItem('fr-b2-serie-grammaire')") is None)
    check('ancienne clé de synchro effacée', 'secret' not in page.evaluate("localStorage.getItem('fr-b2-settings')"))
    check('lot 1 : aucune erreur JavaScript', not errors, str(errors[:3]))

    # ---------- Refonte : accueil, leçons, navigation ----------
    context = browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, locale='fr-FR')
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(BASE + '/')
    expect(page.locator('h1')).to_be_visible()
    page.get_by_role('button', name='Exercices').first.click()
    expect(page.get_by_role('heading', level=1)).to_have_text('Exercices')
    check('accueil : « Exercices » ouvre la page Exercices', True)
    page.goto(BASE + '/')
    expect(page.locator('h1')).to_be_visible()
    check('nouvel apprenant : aucun chiffre à zéro', page.get_by_text('Objectif du jour').count() == 0 and page.get_by_text('Dernières séances').count() == 0)

    page.goto(BASE + '/bibliotheque/a2-m1-s1')
    check('leçon : page du livret par défaut', vu(page.get_by_alt_text('Page 5 du livret A2-M1')))
    page.get_by_role('button', name='Texte', exact=True).click()
    expect(page.locator('main img')).to_have_count(0)
    page.reload()
    expect(page.get_by_role('button', name='Texte', exact=True)).to_have_attribute('aria-pressed', 'true')
    check('leçon : choix « Texte » conservé', True)
    page.get_by_role('navigation', name='Leçons voisines').get_by_role('link', name='Suivant').click()
    expect(page.get_by_role('heading', level=1)).to_contain_text('Séance 2')
    check('leçon : séance suivante', True)

    page.goto(BASE + '/')
    page.get_by_role('link', name='Reprendre ma leçon').click()
    expect(page.get_by_role('heading', level=1)).to_contain_text('Séance 2')
    check('accueil : reprise de la dernière leçon', True)

    mobile = page.get_by_role('navigation', name='Navigation mobile')
    mobile.get_by_role('link', name='Exercices').click()
    expect(page.get_by_role('heading', level=1)).to_have_text('Exercices')
    mobile.get_by_role('button', name='Plus').click()
    check('menu « Plus » ouvert', vu(mobile.get_by_role('link', name='Paramètres')))
    page.keyboard.press('Escape')
    expect(mobile.get_by_role('link', name='Paramètres')).to_have_count(0)
    check('menu « Plus » fermé par Échap', True)
    check('refonte : aucune erreur JavaScript', not errors, str(errors[:3]))

    # Écriture en base interrompue (navigation trop rapide) : la réponse doit être récupérée au chargement suivant.
    coupe = browser.new_context(locale='fr-FR').new_page()
    coupe.goto(BASE + '/grammaire')
    coupe.get_by_role('button', name='2.1 Les temps du passé').click()
    coupe.get_by_label('Réponse 1').fill('pleuvait')
    coupe.get_by_label('Réponse 2').fill('suis sorti')
    coupe.evaluate("() => { IDBObjectStore.prototype.put = function () { this.transaction.abort(); }; }")
    coupe.get_by_role('button', name='Valider').click()
    expect(coupe.get_by_text('✅ Correct')).to_be_visible()
    coupe.goto(BASE + '/revision')
    coupe.get_by_role('button', name='Mes erreurs').wait_for()
    coupe.wait_for_timeout(500)
    check('persistance : réponse récupérée après une écriture interrompue', "'grammaire', True" in diagnostic(coupe), diagnostic(coupe))
    check('persistance : journal vidé après récupération', coupe.evaluate("Object.keys(localStorage).every(k => !k.startsWith('fr-b2-journal-'))"))

    civic = browser.new_context(viewport={'width': 390, 'height': 844}, locale='fr-FR').new_page()
    civic_errors = []
    civic.on('pageerror', lambda e: civic_errors.append(str(e)))
    civic.goto(BASE + '/civique/1')
    first = civic.get_by_alt_text('Page 5 du livret du test civique')
    expect(first).to_be_visible()
    check('civique : la leçon s’affiche', first.evaluate('i => i.complete ? i.naturalWidth > 0 : new Promise(r => i.onload = () => r(true))'))
    civic.get_by_role('button', name='M’entraîner').click()
    for n in range(10):
        civic.get_by_role('group', name='Réponses').get_by_role('button').first.click()
        civic.get_by_role('button', name='Voir mon score' if n == 9 else 'Question suivante').click()
    check('civique : série de 10 terminée', vu(civic.get_by_text('Série terminée')))
    civic.goto(BASE + '/civique/examen')
    civic.get_by_role('button', name='Examen du livret').click()
    civic.get_by_role('group', name='Réponses').get_by_role('button').nth(3).click()
    for n in range(39):
        civic.get_by_role('button', name='Suivante').click()
    civic.on('dialog', lambda d: d.accept())
    civic.get_by_role('button', name='Terminer l’examen').click()
    check('civique : examen noté (question 1 juste)', vu(civic.get_by_role('heading', name='Score : 1/40')))
    civic.goto(BASE + '/civique')
    check('civique : score conservé', vu(civic.get_by_text('Derniers scores : 1/40')))
    civic.goto(BASE + '/civique')
    civic.get_by_role('link', name='Taper les questions').click()
    expect(civic.get_by_role('button', name='Test civique')).to_have_attribute('aria-pressed', 'true')
    target = civic.get_by_test_id('cible').inner_text()
    civic.get_by_label('Recopie la phrase').fill(target)
    expect(civic.get_by_test_id('cible')).not_to_have_text(target)
    check('frappe : question civique recopiée et comptée', '?' in target or '…' in target or '...' in target or ':' in target, target[:60])
    check('civique : aucune erreur JavaScript', not civic_errors, str(civic_errors[:3]))

    narrow = browser.new_context(viewport={'width': 360, 'height': 700}, locale='fr-FR').new_page()
    hidden = []
    for route in ['/frappe', '/dictee', '/revision', '/vocabulaire', '/tableau-de-bord', '/parametres']:
        narrow.goto(BASE + route)
        expect(narrow.locator('main [role=group], main [role=toolbar]').first).to_be_visible()
        hidden += [(route, label) for label in narrow.evaluate("""() => [...document.querySelectorAll('main [role=group], main [role=toolbar]')]
            .filter((g) => g.scrollWidth > g.clientWidth + 1).map((g) => g.getAttribute('aria-label'))""")]
    check('360 px : aucun choix caché', not hidden, str(hidden))

    for reset_at in [4102444800000, 10**15]:
        narrow.goto(BASE + '/dictee')
        answer = narrow.get_by_label('Écris ce que tu entends')
        answer.fill('essai')
        answer.press('Enter')
        narrow.goto(BASE + '/historique')
        narrow.wait_for_timeout(500)
        before = narrow.locator('main').inner_text()
        narrow.goto(BASE + '/parametres')
        narrow.locator('input[type=file]').set_input_files(files=[{'name': 'piege.json', 'mimeType': 'application/json',
            'buffer': ('{"resetAt":%d,"attempts":[],"sessions":[]}' % reset_at).encode()}])
        expect(narrow.get_by_text('Sauvegarde fusionnée')).to_be_visible()
        narrow.goto(BASE + '/historique')
        narrow.wait_for_timeout(500)
        after = narrow.locator('main').inner_text()
        check(f'import piégé ({reset_at}) : historique conservé', 'Aucune séance' not in after and after == before, after[:120])

    browser.close()

print(f'\n{sum(results)}/{len(results)} vérifications réussies')
raise SystemExit(0 if all(results) else 1)
