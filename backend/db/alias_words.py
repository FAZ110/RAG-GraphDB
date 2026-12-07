_PRONOUNS = frozenset(
    """
    on ona ono oni one jego jej ich go mu niego niej nią nim nich nimi im jemu je ją
    który która które którego której których którym którą któremu którzy którymi
    ten ta to tego tej tym tę ci te tych temu tymi tamten tamta tamto ów owa owo
    swój swoja swoje swojego swojej swoich swoim swoją sam sama samo sami
    ja ty my wy mnie nas was nam wam siebie sobie się
    he she it they him her his its their them who which this that these those
    """.split()
)


def is_name(alias: str) -> bool:
    words = alias.split()
    if len(words) != 1:
        return True
    word = words[0].strip(".,;:!?\"'„”()")
    return word.casefold() not in _PRONOUNS and not word.islower()
