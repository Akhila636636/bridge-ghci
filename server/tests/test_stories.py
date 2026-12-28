from app import review, stories
from app.schemas import Pack, Story, Term


def chapter() -> Pack:
    words = {"wave": Term(en="wave", te="తరంగం"), "sound": Term(en="sound", te="ధ్వని"), "two": Term(en="x", te="రెండు పదాలు")}
    return Pack(id="c", title={"en": "Sound"}, glossary=words, sections=[])


def test_drafts_keep_to_their_word_lists() -> None:
    pack = chapter()
    made = stories.drafts(pack)
    assert [s.level for s in made] == [1, 2, 3, 4]
    assert [stories.unknown_words(pack, s) for s in made] == [[], [], [], []]


def test_a_chapter_without_telugu_words_gets_no_drafts() -> None:
    assert stories.drafts(Pack(id="c", title={"en": "x"}, sections=[])) == []


def test_a_story_off_its_list_never_reaches_a_child_even_when_approved() -> None:
    pack = chapter()
    pack.stories = [Story(id="st-g2", level=2, title="t", lines=["తరంగం", "విమానం"])]
    pack.review.approved = ["st-g2"]
    assert "విమానం" in review.settle(pack).warnings["st-g2"][0]
    assert review.for_students(pack).stories == []
