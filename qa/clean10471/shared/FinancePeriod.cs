using System.Globalization;

namespace LealInfoPDV.Pets.Shared;

internal static class FinancePeriod
{
    internal static (DateTime Start,DateTime End) Resolve(string action,string range,DateTime today)
    {
        if(action!="period" && (action!="report"||string.IsNullOrEmpty(range)))return (today.Date,today.Date);
        var dates=range.Split('|');
        if(dates.Length!=2)throw new FormatException("Informe data inicial e final.");
        var start=DateTime.ParseExact(dates[0],"dd/MM/yyyy",CultureInfo.InvariantCulture,DateTimeStyles.None);
        var end=DateTime.ParseExact(dates[1],"dd/MM/yyyy",CultureInfo.InvariantCulture,DateTimeStyles.None);
        if(start>end||end==DateTime.MaxValue.Date)throw new FormatException("Período inválido.");
        return (start,end);
    }
    internal static string Query(string action)
    {
        const string sales=" FROM sales WHERE sold_at >= $a AND sold_at < $b";
        const string cash=" FROM cash_movements WHERE occurred_at >= $a AND occurred_at < $b";
        return action switch {
            "cash"=>"SELECT type,COUNT(*),ROUND(SUM(amount),2)"+cash+" GROUP BY type ORDER BY type",
            "moves"=>"SELECT substr(occurred_at,12,5),type,description,amount"+cash+" ORDER BY occurred_at DESC,id DESC",
            "report"=>"SELECT 'Total',COUNT(*),COALESCE(ROUND(SUM(total),2),0)"+sales+" UNION ALL SELECT payment,COUNT(*),ROUND(SUM(total),2)"+sales+" GROUP BY payment",
            _=>"SELECT id,sold_at,payment,total"+sales+" ORDER BY sold_at DESC,id DESC"
        };
    }
}

