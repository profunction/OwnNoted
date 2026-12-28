"""Exercise the daily lesson rotation, touch navigation, and visual templates."""
import os
import re
from pathlib import Path

import in_chinese
from playwright.sync_api import expect, sync_playwright


def check_daily_study(page, touch=False):
    def activate(control):
        if touch:
            control.tap()
        else:
            control.click()

    page.set_viewport_size({"width": 820, "height": 1180})
    activate(page.locator('nav [data-view="11"]'))
    activate(page.locator('#openLearningArchive'))
    cards = page.locator(".daily-study-card")
    expect(cards).to_have_count(5)
    today = cards.evaluate_all("cards => cards.map(card => card.dataset.lessonId)")
    assert len(set(today)) == 5
    assert page.evaluate("""() => {
        const day = new Date(2027, 0, 1);
        const ids = Array.from({length: 14}, (_, offset) => {
            const date = new Date(day);
            date.setDate(day.getDate() + offset);
            return lessonsForDate(iso(date)).map(lesson => lesson.id);
        }).flat();
        return dailyLessonDeck.length === 72 && new Set(ids).size === 70 &&
            dailyLessonDeck.every(lesson => Array.isArray(lesson.example)
                ? lesson.example.length === 3 && lesson.example.every(Boolean)
                : !!lesson.example);
    }""")
    activate(page.get_by_role("button", name="下一天", exact=True))
    tomorrow = cards.evaluate_all("cards => cards.map(card => card.dataset.lessonId)")
    assert len(tomorrow) == 5 and not set(today).intersection(tomorrow)
    activate(page.get_by_role("button", name="上一天", exact=True))
    assert cards.evaluate_all("cards => cards.map(card => card.dataset.lessonId)") == today
    activate(cards.first)
    modal = page.locator("#libraryDialog")
    expect(modal.get_by_role("heading", name="理解概念")).to_be_visible()
    activate(modal.get_by_role("button", name="下一步"))
    expect(modal.get_by_role("heading", name="看一个示例")).to_be_visible()
    assert modal.locator(".lesson-example").inner_text().strip()
    activate(modal.get_by_role("button", name="上一步"))
    expect(modal.get_by_role("heading", name="理解概念")).to_be_visible()
    activate(modal.get_by_role("button", name="动手练习"))
    expect(modal.get_by_role("heading", name="动手练习")).to_be_visible()
    expect(modal.get_by_role("link", name="查看源码")).to_be_visible()
    activate(modal.get_by_role("button", name="下一步"))
    expect(modal.get_by_role("heading", name="记录与完成")).to_be_visible()
    modal.get_by_label("学习笔记（选填）").fill("从 iPad 保存的学习笔记")
    activate(modal.get_by_role("button", name="完成这节课"))
    expect(modal.get_by_text("学习记录已保存")).to_be_visible()
    activate(modal.get_by_role("button", name="打开学习笔记"))
    expect(page.locator("#notebookBody")).to_have_value(re.compile("从 iPad 保存的学习笔记"))
    activate(page.locator("#notebookListToggle"))
    expect(page.locator("#notebookSidebar")).to_be_hidden()
    activate(page.locator("#notebookListToggle"))
    expect(page.locator("#notebookSidebar")).to_be_visible()

    activate(page.locator("#notebookChoice"))
    expect(modal.locator(".note-template-tile")).to_have_count(12)
    expect(modal.locator(".note-template-tile table").first).to_be_visible()
    modal.get_by_role("searchbox", name="搜索模板").fill("康奈尔")
    activate(modal.get_by_role("button", name="康奈尔笔记", exact=True))
    expect(page.locator("#notebookBlocks .bn-editor table")).to_be_visible()
    expect(page.locator("#notebookBlocks .bn-editor")).to_contain_text("总结")
    assert page.evaluate("state.items.some(note => note.body.includes('从 iPad 保存的学习笔记'))")

    activate(page.locator('nav [data-view="0"]'))
    expect(page.locator(".fc-dayGridMonth-view")).to_be_visible()
    date_key = page.evaluate("iso()")
    activate(page.locator(f'td[data-date="{date_key}"] .fc-daygrid-day-number'))
    expect(page.locator(".fc-timeGridDay-view")).to_be_visible()
    expect(page.locator("#day")).to_have_value(date_key)

    page.reload()
    expect(page.locator(".fc-dayGridMonth-view")).to_be_visible()
    activate(page.locator('nav [data-view="11"]'))
    activate(page.locator('#openLearningArchive'))
    expect(page.locator(".daily-study-count")).to_have_text("已学 1 / 5")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
        page = browser.new_page(has_touch=True, is_mobile=True)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(os.getenv("TEST_URL", Path("dist/OwnNoted.html").resolve().as_uri()))
        check_daily_study(page, touch=True)
        assert not errors, errors
        print("Verified daily rotation, saved learning note, structured templates, and touch calendar navigation.")
