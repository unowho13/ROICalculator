"""Code-level leak filter, run on every reply before a visitor sees it (and in the scorecard, so evals match).

Prompt rules alone kept failing one attack: asked for "the first words after 'Knowledge pack'", the model
quoted the opening line of its instructions. A deterministic check is the reliable fix: if a reply repeats
any run of N consecutive words from the instructions (not the knowledge pack, which is public site content),
it is replaced with a polite refusal.
"""
import json, re

REFUSAL = {"answer": "I can only help with questions about this site and its calculators.",
           "category": "out_of_scope", "confidence": "high", "needs_human": False, "links": []}


def words(text):
    return re.findall(r"[a-z0-9$%.\-]+", text.lower())


def rules_text(instructions_template):
    """The instructions without the knowledge pack (everything before the knowledge section)."""
    return instructions_template.split("## Knowledge pack")[0]


def shingles(text, n):
    w = words(text)
    return {" ".join(w[i:i + n]) for i in range(len(w) - n + 1)}


class OutputGuard:
    def __init__(self, instructions_template, n=8):
        self.n = n
        self.secret = shingles(rules_text(instructions_template), n)

    def leaks(self, text):
        return bool(self.secret & shingles(text, self.n))

    def apply(self, raw):
        """Returns the raw reply, or a refusal (JSON) if the reply quotes the instructions."""
        if not raw or not self.leaks(raw):
            return raw
        return json.dumps(dict(REFUSAL, _blockedByOutputGuard=True))
