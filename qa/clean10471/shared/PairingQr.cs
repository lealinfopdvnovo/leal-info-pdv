using System.Net;
using System.Text.RegularExpressions;
using Net.Codecrete.QrCodeGenerator;

namespace LealInfoPDV.Pets.Shared;

internal static class PairingQr
{
    // The server enforces the five-minute lifetime. No device-clock dependency.
    internal static string Payload(string route,string pin,bool internet)
    {
        if(!Regex.IsMatch(pin,"^[0-9]{8}$"))throw new ArgumentException(nameof(pin));
        if(internet){if(!Regex.IsMatch(route,"^[a-f0-9]{32}$"))throw new ArgumentException(nameof(route));}
        else {
            if(!IPAddress.TryParse(route,out var ip)||ip.AddressFamily!=System.Net.Sockets.AddressFamily.InterNetwork)throw new ArgumentException(nameof(route));
            var b=ip.GetAddressBytes();
            if(!(b[0]==10||b[0]==192&&b[1]==168||b[0]==172&&b[1]>=16&&b[1]<=31)||ip.ToString()!=route)throw new ArgumentException(nameof(route));
        }
        return "LEALPDV|"+MobileConfiguration.Current.QrVersion+"|"+MobileConfiguration.Current.ClientCode+"|"+(internet?"R":"L")+"|"+route+"|"+pin;
    }
    internal static QrCode Encode(string route,string pin,bool internet)=>QrCode.EncodeText(Payload(route,pin,internet),QrCode.Ecc.Medium);
}

