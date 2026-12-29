import { test, expect } from "@playwright/test";
import { login } from "./helpers/auth";

test.describe("Mobile — Navigation", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("affiche la barre de navigation mobile en bas", async ({ page }) => {
    await page.goto("/dashboard");
    // La nav mobile est visible (md:hidden = visible sur mobile)
    const mobileNav = page.locator("nav.mobile-nav");
    await expect(mobileNav).toBeVisible();
  });

  test("les 4 onglets principaux sont visibles", async ({ page }) => {
    await page.goto("/dashboard");
    const mobileNav = page.locator("nav.mobile-nav");
    await expect(mobileNav.getByText("Accueil")).toBeVisible();
    await expect(mobileNav.getByText("Donateurs")).toBeVisible();
    await expect(mobileNav.getByText("Nouveau")).toBeVisible();
    await expect(mobileNav.getByText("CERFA")).toBeVisible();
  });

  test("le hamburger ouvre le menu à gauche", async ({ page }) => {
    await page.goto("/dashboard");
    const menuButton = page.getByRole("button", { name: "Ouvrir le menu" });
    const buttonBox = await menuButton.boundingBox();
    expect(buttonBox!.x).toBeLessThan(30);
    expect(buttonBox!.y).toBeLessThan(50);
    await expect(page.locator("nav.mobile-nav button")).toHaveCount(0);
    await menuButton.click();
    const drawer = page.getByRole("dialog", { name: "Menu principal" });
    for (const label of ["Bilan", "Campagnes", "Liens de paiement", "Communication", "Import CSV", "Paramètres", "Déconnexion"]) {
      await expect(drawer.getByText(label, { exact: true })).toBeVisible();
    }
    await expect.poll(async () => drawer.evaluate(el => Math.abs(el.getBoundingClientRect().left))).toBeLessThan(1);
    const box = await drawer.boundingBox();
    expect(box!.width).toBeLessThan(page.viewportSize()!.width);
    expect(box!.height).toBeGreaterThanOrEqual(page.viewportSize()!.height - 1);
    await drawer.getByRole("button", { name: "Fermer le menu" }).click();
    await expect(drawer).toBeHidden();
    await menuButton.click();
    await page.touchscreen.tap(page.viewportSize()!.width - 8, 130);
    await expect(drawer).toBeHidden();
  });

  test("le volet reste utilisable en paysage", async ({ page }) => {
    await page.setViewportSize({width: 700, height: 330});
    await page.getByRole("button", {name: "Ouvrir le menu"}).click();
    const drawer = page.getByRole("dialog");
    await drawer.getByText("Déconnexion").scrollIntoViewIfNeeded();
    await expect(drawer.getByText("Déconnexion")).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
  });

  test("navigation mobile vers Donateurs fonctionne", async ({ page }) => {
    await page.goto("/dashboard");
    await page.locator("nav.mobile-nav").getByText("Donateurs").click();
    await expect(page).toHaveURL(/donateurs/);
  });

  test("navigation mobile vers Nouveau CERFA fonctionne", async ({ page }) => {
    await page.goto("/dashboard");
    await page.locator("nav.mobile-nav").getByText("Nouveau").click();
    await expect(page).toHaveURL(/cerfa\/nouveau/);
  });

  test("navigation mobile vers CERFA fonctionne", async ({ page }) => {
    await page.goto("/dashboard");
    await page.locator("nav.mobile-nav").getByText("CERFA").click();
    await expect(page).toHaveURL(/\/cerfa$/);
  });

  test("navigation mobile vers Bilan via le menu latéral", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Ouvrir le menu" }).click();
    await page.getByText("Bilan").click();
    await expect(page).toHaveURL(/recapitulatif/);
  });

  test("navigation mobile vers Paramètres via le menu latéral", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Ouvrir le menu" }).click();
    await page.getByRole("dialog").getByText("Paramètres").click();
    await expect(page).toHaveURL(/parametres/);
  });
});

test.describe("Mobile — Mise en page", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("la sidebar desktop est masquée sur mobile", async ({ page }) => {
    await page.goto("/dashboard");
    const sidebar = page.locator("aside.sidebar");
    // Sur mobile, la sidebar est cachée (md:block)
    await expect(sidebar).toBeHidden();
  });

  test("le dashboard s'affiche correctement sur mobile", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.locator("main")).toBeVisible();
    // Pas de débordement horizontal
    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    const viewportWidth = await page.evaluate(() => window.innerWidth);
    expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 5);
  });

  test("la liste des donateurs s'affiche sur mobile", async ({ page }) => {
    await page.goto("/donateurs");
    await expect(page.getByRole("heading", { name: /donateur/i })).toBeVisible();
  });

  test("le formulaire nouveau donateur est utilisable sur mobile", async ({ page }) => {
    await page.goto("/donateurs/nouveau");
    await expect(page.getByRole("heading", { name: /nouveau donateur/i })).toBeVisible();
    await expect(page.locator('input[name="nom"]')).toBeVisible();
    // Le formulaire ne dépasse pas l'écran
    const formWidth = await page.locator("form").evaluate((el) => el.scrollWidth);
    const viewportWidth = await page.evaluate(() => window.innerWidth);
    expect(formWidth).toBeLessThanOrEqual(viewportWidth + 5);
  });

  test("le formulaire nouveau CERFA est utilisable sur mobile", async ({ page }) => {
    await page.goto("/cerfa/nouveau");
    await expect(page.locator('select[name="donateurId"]')).toBeVisible({ timeout: 6000 });
    await expect(page.locator('input[name="montant"]')).toBeVisible();
  });

  test("la page paramètres s'affiche sur mobile", async ({ page }) => {
    await page.goto("/parametres");
    await expect(page.getByRole("heading", { name: /association|paramètre/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /enregistrer/i })).toBeVisible({ timeout: 6000 });
  });

  test("la page réglages s'affiche sur mobile", async ({ page }) => {
    await page.goto("/reglages");
    await expect(page.getByRole("heading", { name: /réglage/i })).toBeVisible();
  });
});

test.describe("Mobile — Authentification", () => {
  test("la page de connexion s'affiche correctement sur mobile", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("img", { name: "Trouma Pro", exact: true })).toBeVisible();
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
  });

  test("connexion fonctionne sur mobile", async ({ page }) => {
    await login(page);
    await expect(page).toHaveURL(/dashboard/);
    // La nav mobile est bien présente après connexion
    await expect(page.locator("nav.mobile-nav")).toBeVisible();
  });
});

test("installation depuis le bandeau du CRM", async ({ page, browserName }) => {
  await login(page);
  await page.setViewportSize({ width: 320, height: 640 });
  const button = page.getByRole("button", { name: "Installer", exact: true });
  await expect(button).toBeInViewport({ ratio: 1 });
  await button.click();
  const dialog = page.getByRole("dialog", { name: "Installer Trouma Pro" });
  await expect(dialog).toContainText(browserName === "webkit" ? "Partager" : "Chrome");
  await dialog.getByText("J’ai compris").click();
  await expect(dialog).toBeHidden();
});

test("installation native proposée puis bouton masqué", async ({ page }) => {
  await page.goto("/login");
  const button = page.getByRole("button", { name: "Installer", exact: true });
  await expect(button).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: async () => ({ outcome: "accepted" }),
    });
    return !window.dispatchEvent(event);
  })).toBe(true);
  await button.click();
  await expect(button).toBeHidden();
});

test("aucune invitation dans l’app déjà ouverte", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "standalone", { value: true });
    Object.defineProperty(navigator, "userAgent", { value: "iPhone Mobile" });
  });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Installer" })).toHaveCount(0);
  await expect(page.getByText("Ouvrir dans votre navigateur")).toHaveCount(0);
});
