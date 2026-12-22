"""Parcours de bout en bout. Prérequis : `npm run build && npm start`, puis `npm run test:e2e`."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get('BASE_URL', 'http://localhost:3000')
SHOTS = Path(__file__).parent / 'captures'
SHOTS.mkdir(exist_ok=True)
ROUTES = ['/', '/frappe', '/dictee', '/revision', '/vocabulaire', '/grammaire', '/bibliotheque', '/bibliotheque/ch2',
          '/historique', '/couverture', '/parametres']
VIEWPORTS = {'ordinateur': (1366, 850, False), 'tablette': (820, 1180, True), 'mobile': (390, 844, True), 'mobile-paysage': (844, 390, True)}
results = []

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
    check('grammaire : bonne réponse reconnue', page.get_by_text('✅ Correct').is_visible())
    page.get_by_role('button', name='Suivant').click()
    page.get_by_label('Réponse 1').fill('sommes arrivé')
    page.get_by_label('Réponse 2').fill('avait commencé')
    page.get_by_role('button', name='Valider').click()
    check('grammaire : erreur détaillée', page.get_by_text('Mot oublié').is_visible())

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
    check('vocabulaire : QCM corrigé', page.locator('form [role=status]').count() == 1)

    # Persistance, révision, historique, sauvegarde.
    page.goto(BASE + '/revision')
    page.get_by_role('button', name='Mes erreurs').click()
    start = page.get_by_role('button', name='Commencer')
    check('révision : les erreurs sont proposées', start.is_enabled(), start.text_content())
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
    browser.close()

print(f'\n{sum(results)}/{len(results)} vérifications réussies')
raise SystemExit(0 if all(results) else 1)
