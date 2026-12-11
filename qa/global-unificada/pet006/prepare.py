"""Build the Angra coach as the only PET customization for client 006."""
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from next_round import apply_angra_help_timing


def replace_once(source, old, new):
    if source.count(old) != 1:
        raise ValueError(f"Unexpected coach source near {old!r}")
    return source.replace(old, new, 1)


qa = here.parent.parent
coach = apply_angra_help_timing(
    (qa / "angra-help-premium/Coach.cs").read_text(encoding="utf-8-sig"),
    qa / "angra-help-reading/prepare.py",
    replace_once,
)
# This type and private method are the ownership contract checked by GLOBAL 10.470.
coach = replace_once(coach, 'QaIsolation.Isolated&&current!=null&&(string?)current.GetType().GetProperty("ClientCode")!.GetValue(current)=="005"',
    'current!=null&&(bool?)current.GetType().GetProperty("Active")!.GetValue(current)==true&&(string?)current.GetType().GetProperty("ClientCode")!.GetValue(current)=="006"')
coach = replace_once(coach, 'Identity="005",Version="1.12"', 'Identity="006",Version="1.0"')
target = Path(sys.argv[1])
target.write_text(coach + """
public sealed class Pet006Extension : IPetExtension
{
    public void Customize(Form form) => Coach.Apply(form);
}
""", encoding="utf-8")
