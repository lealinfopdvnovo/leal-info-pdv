using System;
using System.Globalization;
using Microsoft.Data.Sqlite;
namespace LealInfoPDV.Generation474;
// Local authenticated candidate database transaction. No public call or
// automatic network action. Pending entries are a durable outbox, not sent alerts.
internal sealed record DailyCloseRecord474(string ClosureId,string BusinessDay,long TotalSoldCents,long SaleCount);
internal static class DailyClose474
{
    // Caller must have the current verified company/activation from the 474 login.
    // A committed row is immutable. Changed totals after closure require an
    // explicit discrepancy/reopen workflow; never silently send a second alert.
    internal static DailyCloseRecord474 Commit(SqliteConnection db,string company,string activation,DateOnly businessDay)
    {
        if(!Valid(company)||!Valid(activation))throw new InvalidOperationException("Identidade 474 inválida.");
        string day=businessDay.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture);
        string end=businessDay.AddDays(1).ToString("yyyy-MM-dd",CultureInfo.InvariantCulture);
        using var tx=db.BeginTransaction();
        using(var schema=db.CreateCommand()){
            schema.Transaction=tx;schema.CommandText="""
            CREATE TABLE IF NOT EXISTS close_outbox_474(company TEXT NOT NULL,activation TEXT NOT NULL,business_day TEXT NOT NULL,
              closure_id TEXT NOT NULL UNIQUE,total_cents INTEGER NOT NULL CHECK(total_cents>=0),sale_count INTEGER NOT NULL CHECK(sale_count>=0),
              PRIMARY KEY(company,activation,business_day));
            """;schema.ExecuteNonQuery();
        }
        long total=0,count=0;
        using(var sales=db.CreateCommand()){
            sales.Transaction=tx;
            sales.CommandText="SELECT total FROM sales WHERE sold_at >= $day AND sold_at < $end ORDER BY id";
            sales.Parameters.AddWithValue("$day",day);sales.Parameters.AddWithValue("$end",end);
            using var rows=sales.ExecuteReader();
            while(rows.Read()){
                var value=Convert.ToDecimal(rows.GetValue(0),CultureInfo.InvariantCulture);
                if(value<0)throw new InvalidOperationException("Total de venda inválido.");
                checked{total+=(long)decimal.Round(value*100,0,MidpointRounding.AwayFromZero);count++;}
            }
        }
        using var read=db.CreateCommand();read.Transaction=tx;read.CommandText="SELECT closure_id,total_cents,sale_count FROM close_outbox_474 WHERE company=$company AND activation=$activation AND business_day=$day";
        read.Parameters.AddWithValue("$company",company);read.Parameters.AddWithValue("$activation",activation);read.Parameters.AddWithValue("$day",day);
        string? old=null;long oldTotal=0,oldCount=0;
        using(var rows=read.ExecuteReader()){if(rows.Read()){old=rows.GetString(0);oldTotal=rows.GetInt64(1);oldCount=rows.GetInt64(2);}}
        if(old!=null){if(oldTotal!=total||oldCount!=count)throw new InvalidOperationException("Houve vendas após o fechamento. Revisão necessária; nenhum novo alerta foi criado.");tx.Commit();return new(old,day,total,count);}
        var record=new DailyCloseRecord474(Guid.NewGuid().ToString("N"),day,total,count);
        using var add=db.CreateCommand();add.Transaction=tx;add.CommandText="INSERT INTO close_outbox_474 VALUES ($company,$activation,$day,$id,$cents,$count)";
        add.Parameters.AddWithValue("$company",company);add.Parameters.AddWithValue("$activation",activation);add.Parameters.AddWithValue("$day",day);add.Parameters.AddWithValue("$id",record.ClosureId);add.Parameters.AddWithValue("$cents",total);add.Parameters.AddWithValue("$count",count);add.ExecuteNonQuery();
        tx.Commit();return record;
    }
    private static bool Valid(string s)=>s!=null&&System.Text.RegularExpressions.Regex.IsMatch(s,"^[A-Za-z0-9_-]{16,128}$");
}
