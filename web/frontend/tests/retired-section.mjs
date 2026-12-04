// Component-only entry. Product bookmarks are tested in settings-directory.spec.mjs.
import { ready } from './fixtures.mjs';

export const sectionFixtureUrl = key => '/static/app/tests/components/retired-section.html?section=' + encodeURIComponent(key);
export async function visitSectionFixture(page, key) {
    await page.goto(sectionFixtureUrl(key));
    return ready(page);
}
