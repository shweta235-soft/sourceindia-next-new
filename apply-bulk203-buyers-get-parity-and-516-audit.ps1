# BULK203 - Five Buyers GET parity; FULL 516-route native cutover audit.
# Windows PowerShell 5.1 compatible. NO git worktree, npm ci, DB writes or HTTP requests.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = (Get-Location).Path
$prerequisites = @('package.json','scripts/bulk200-remediation-plan.mjs',
 'migration/reports/bulk199-master-parity.json',
 'src/lib/localBulk168Buyers.ts',
 'legacy/sourceindia-express/controllers/buyerController.js')
foreach($item in $prerequisites){
 if(-not [IO.File]::Exists((Join-Path $root $item))){throw ('BULK203 missing prerequisite: '+$item)}
}
foreach($route in @('count','server-side','filtered','get-buyer-sourcing-interests','chart')){
 $file=Join-Path $root ('src/app/v2/api/buyers/'+$route+'/route.ts')
 if(-not [IO.File]::Exists($file)){throw ('BULK203 missing existing Buyers GET route: '+$route)}
 $code=[IO.File]::ReadAllText($file)
 if(-not $code.Contains("bulk168Read(req,'"+$route+"')")){
  throw ('BULK203 route changed; refusing unexpected rewrite: '+$route)
 }
}
if(-not (Get-Command node -ErrorAction SilentlyContinue)){throw 'BULK203 requires Node.js.'}
function B203-Hash([byte[]]$data){
 $sha = [Security.Cryptography.SHA256]::Create()
 try{return ([BitConverter]::ToString($sha.ComputeHash($data))).Replace('-','').ToUpperInvariant()}
 finally{$sha.Dispose()}
}
function B203-Decode([string]$payload,[string]$expected){
 $compressed=[Convert]::FromBase64String($payload)
 $inputStream=[IO.MemoryStream]::new($compressed)
 $reader=New-Object IO.Compression.GzipStream($inputStream,[IO.Compression.CompressionMode]::Decompress)
 $result=New-Object IO.MemoryStream
 try{$reader.CopyTo($result);$raw=$result.ToArray()}
 finally{$reader.Dispose();$inputStream.Dispose();$result.Dispose()}
 if((B203-Hash $raw) -ne $expected){throw 'BULK203 embedded payload checksum mismatch.'}
 return ,$raw
}
$patches=@(
  @{OldSha='79C05E0E9599BFCEBD1C25938C68EACD5B386C010270C454A4D77E813B13464B';NewSha='A7DC565633C32C0CEB54C96529E46E05D68BAC6CBCDE5C77CFFD8064468DE006';Old='H4sIAAAAAAAC/5VSX0vDMBx891PEIiRhIyj4VjopZeBwOFkHPohssU23aJrM/IHp2He3WbutUyf4lON+xy93l4BMSWOBYVRniygTjEr0TubMIlhzEHevri9xyAvUiKJIOiGwZtZpCTwOz8B+jNf1xkwJEz0Fyeg+iSfTxxRBALuOFJKWrDqFP3HQhY6wknIBPSrVCxesghlRek4l/6SWKzn12i3rDNPTjFo2V/rDM4o0M2N3KGvQc+UKFFxYphMlc7J0ZoEggh3vjJR0iVZRb3axXm3AcHDXBzegnybxQx/AczjD5FVxWXkejQHEHYghDmmes2YNIWS/BeGox0xGlywf8je2qwHjcHMGmi6csapkepAfN3zgq5abklvaU0UfJHj9PWCQxOkEubopnoM4BcltPMY/MwZHidoJWvtbIYrq/mP7nqnf5vBHtqpTxv3wN8t//pH/ON9e4D1/ATVjA1vXAgAA';New='H4sIAAAAAAAC/4VSUW/TMBB+3684KiTHWpSBxBNVhkKoxMTYxjKJh2rqXOeaGBI72A4Uuv137CRtUzqJl/hyvrvv+84fnJ3BbN1oNAa4qpdCooFVW1ULyWqEX8KWYJBpXsJPwcCWCFnyeQbXt1Bo1TYhSGUhufoQnYAblSpprG65haVynVzJXFjhkrDEldIIvDVW1agvcjAKsi+X0FSMY6mqHDUo7b81s7x0NByZ3Li53A8dWMS8QiaDH1GBNiB9jtDw9ZtXNPS0D+93QoaS6QmIVTBMimPprh8fu7b+h2q0rZbg4+kWuKNzw7Q1b502IYv5fTy/D7v0e09xnB4j0E0/gKvKxPNJen2VJneLr1lAgIRttPLE3Fn5k05C0kZYM1ERH9VqKSp0IY+ULpgUf5jfYy/GZ1uDesGZxULp3z6jouHO2G3Eh8izGsmImtaUQRRFnlhUsyZYx+cPLzfrJ7i8+DSDdzDL0uRmBuQFeaB0uld63BnQ+BwNZw3ml+I7bpW7rqduE365dPMv9n92cUxjcsxijNqhbCFHYBXKwrp3WInKonbmzPteEpDTUdk3JaQj4jxN6CmhhE5ZnmO+U7uH7jCGV905+dBz+7wznfecozSqfdZoByXHdCdpkt0Fbf/mIockg/Rjcvv8nkbUxysazfci/gIWAAd5+AMAAA=='},
  @{OldSha='F043EA3D1C8E6A5959742B53E888A0DA8E7F7C8F9F16F34765700B194C25EDFC';NewSha='66B60A38C3E402E3346BAAE2B29650A6026340F6FD7C6ADCF21015DDC3F4EE72';Old='H4sIAAAAAAAC/1NQUFAI93ANclVQqU7Oz0vJLMnMzyvWy8rPzNNQV3D0c1FQ16xV8A9ycQ1ScIpUKNUrLU4tis9MUXBxDXZW8PH09QxRMDIwMEjQScrMSynWtOYCAM5Axi1SAAAA';New='H4sIAAAAAAAC/y2NyQrCMBCG7z7FfxDagoS6nQShakHBBaogntwy1ZGawCRBRXx3Fb1/CwCsx3mRo/48WqPZszVOXSybOEI2HyFKXlgUo7zAYIOggiPZska2HGI6mU1WaHXTtLlrHNhol/RqnyCXsdibUxWZkz/3v0CaCPkgBiRiJe40241oEB4kKLnyJKQh5ELlQfcjkXZw+5JQ8ZU94l9BoaCSDf0Vp6LP7g1FftoHwQAAAA=='},
  @{OldSha='4DE1D4D0EE11E3D485AD0C6614346FE0D2D4692734302CABD3B80A1DCFDFDD09';NewSha='9D60A611919AD6DECB9AE147A1A1F13D701F506F9424FF64C23BCFB1F891DAEE';Old='H4sIAAAAAAAC/1NQUFAI93ANclVI0istTi2Kz0yxtVfwD3JxDVJwigQKZpak5sYnJ5akpucXVQJldaBCxaVJSKIKPp6+niEKhgYGBgk60SCDYjWtuQDk5x+2XQAAAA==';New='H4sIAAAAAAAC/02NSwuCQBhF9/2Ku0tBRHusogJJSCgCCSIizMenDagD38xQ/vtGatH2nMu5AHDZx2mMwjeKOBPVeotTuotTRFcLhaYuK3NNjeTBWu+HlCn+KA7JMTljtgyC8OHdxtLdXU1sXNQOy5fyW+ob/dyMi8Bl0oZ7ELNkZxHOvWlkBmIoabgUfQPRa2JSWoHeJVEFldeEVnRCw/k2/Kk9+AC77+gxvwAAAA=='}
)
$payloads=@(
  @{Path='scripts/bulk203-master-cutover-audit.mjs';Sha='F40357E34B5F424C2C3CA08142EC62A50F31A6FC7ACCFB3BD1AFBF8EBD72A002';Data='H4sIAAAAAAAC/51a/XbaVhL/309xs81aki0EOElPA1F8sE0Sdm3jAm67x7iyQBdQLCR6r7AhwDl9h90n7JPszP2QhE3S7rY5tnQ/ZubOnfnNh1w+OCAn1+f/PKq8IqUSYdQPSkkcLcloHkWlx4Tdp4xSEoT+OE54Gg6JP2QJ5+RN9XsS0bE/XJJkRpmfhknMnT1yQC4T8qnXu7LJ2QksHlLObdK9wIH5LEr8AF4TRngyZ0NKpkkQjsKh2k4+hHEQxmNOfEaRFk995MnoQ0gfydCH2cBPKZC4bPfIjCXJiMC/xlWLDOjEfwgT5kdk5rMwXSKXkR9Gc0ZRrvJeOJ0lLCUrugh5yrvLeGjjeT+EERUvj7CLZm/T+yBk2SL9jALhw4aMWDIlRpwEtDbiRj2jzihPogdqf07CGLZGcAB4g/2xP6U2XaT4e2v7zE8nBQIjkOC6c95LrmB8a+GcRVuMphTuBTXXSR65DQvjlMbBGZ3BTxoPQ9ATB52d+MN7GMGTcU3PKQ/m0f1RpVIqkCnNIj92pp/xOEO4j5R02u2eq05kqjOYWwKaUhxnSlPfAQEtyzYcx7AyCs2rdqfnojZMpGYb03AszaXMKG7lQpTq27elqc9Tykry+pzPPIlzOu3r3lmr8006+WK6GEbzgAZuDFbTpal5Y0ySKfUGfhxTxg3bAKu6pyk+CbV5UxrP4YXTNEX7g8cpnQ5g7SSceaiW5yO4iE7BwPAhBNWDnlIPTJmOEwa6L47y+WBrAuTiEfCizBuGbDiPfCEVo2MwTeVM8D7nsMAfggWBQoR4UQQjyNSbwEpNDsh7fjANY/W8xWvk//ZsoPB+m2stDmag3pS7N3vE+NjskfLDUdmfhXBBSzh4eZjM4xQI7JgCQR/g6ngY0N0LwGhQF4Fh76Y9pmlJPJYEMsAllLT2+G6Kw4nPUmPvtr43msdDVBl59KN7c5REAWV2Mk/dm1trtUfCkfki93k1b1mMpnMWE1hX3yOjhJlaCylbIqgU3F7TXD2G6QT9qLecUV5L2ZxuLGSBPMRGBz3EdV3hsB6g2xyczlivtyedGHDg+eg4fD4oMdawQDiwzDkFWYkUFN1Q+oOSLt9o1YsihfwsZHQI1rI0LUvqCPaihsRCGnFaXI0HNK39/XLfMY9rKV+nfLH+zOHfYg3gYL0sOwDBaeHAsFgDoyBtOTz8Qt+51crR6wP8YQEvZzbnEzkNXDd7pHgBm/wSZWT4EPljbg6SYIn6VSfGMbjUurjTMgjXH7ypVPuDdZykBIAoAiwDownWvfZZ22tdXJ03L5qXvTUEi/ytebbOnr2LplUO5XEEL0vwkKIaV+1ut3Vy3vSAidfueFfnjdPmp/b5WbODWCOE6A9ADGS3/tD65aK57p2cWSAQo7/NQem8zw9hHlwDohzI9ZtvoaxydEnxwTrm8xniFw3+giSty9M2Ct9rep8al2fnBUmiZOhH58JcmosZ8OYnLAzGdB09H+uAeMBp3b/pO/i/XNK//boE582PjdN/ec1frjrNbtc76bTOPjYz3pfNX3re1fXJeevUg2DsnTS6TQ9ixFptw7H1eeun5vZsp3nR7skxfJ2k6YzDpZb75Ztf+9z4293tYR+8vo9u3y9/XbgCnXan9bF1KQRT9iUWooXRhQicmaENk+kMwPXET4eTLtgrNwXAaci4nCPcgz+0wKTGlKnZ9Vr8flex0glLHkmTMcAOoxU/+FEYkAFSIxIplXZeyI1KHGG+5TJpRBGpVkrVI/I4AZgjGPQmEEUxxYoiCOh1kqQw8xiid0IEBsgmPuETcYYwhjwHwhyd4VEcCWAQUciYJfMZdy8gNDtDGkZS6nL1yKrLqXdybhQlCdOTFT15eKjRTL6D875zxaL9fT1y9N7N9KSxaOBz+pyu3GFh0sN8uenvcgxhR99PgzF/6WBaYq4iGo/TSU0u2timZ4eW+x6pH5rhO0HnuFqrWAK3NgJFQFZ5IS6cUetYjKCiFXBAMrvj2EcWJGhTJVj1KDeZG8dxdoiFZEAokAi3whoTth/fwI/bGoSa211GNvXvqbAwNK88fwW4ZJhpuEeV1znAzRgksGEKthi4KEO+4dbhQNY0fXuACnH4MGG05Mvf67XvyFDjCBCgp2jZjJoDNWzhCkwzn83joNCmFABhm7vPHaMgmCOVYakAW0ejS0YjyJzcSj23wxDewneCntpRD5V1SVZwxXAut0iZR+GQmpKYLX8dCgo3IWQpasDVI2gCWVhZhUHtDguZlyut2sNwc2enEKhrgA8/tZo/e71PzUsPYNqwBXNPXHxNCqKEtNEwlWx6ZurPTOa+N1fgnZMkqDFHPtioPHjDX7ZUNM6JB1ugDryK35AkSMKixPAQxXjNaHXb5w0IR96PDZDqsnHuXX1CZGxfnv/LsEFLo5BBbu4NWAL5u6eEqmx2hs+nducDQCy/UFPm1PZA1gBZkWDLKNt8CLFSoLkJAva4TyoLRSO3ksESUwSRXF+AbrZJCXUt3Pc3C0dkGQupgtuClQFschcYac3mRiGRQmftzJH1H+S6kJVaeeojOXIXFognDznx9VpgayGXw2FM5dR6K59Bijgjj+JA9ikzE6RhCSkcyP5MXCb4ImBLsyABxWiJFkbSRCAyuFJAJjSCOhiQmmAy4s/TZIqywzGXcBk4MCFjf+ZIYj3AA8R8EA+r7czRdV3MwzFcINS5SCyrc6ch58gXiTkSp8u/mjIfXsvigK+xaOCQRWICAgn+WhQGlsrZtH1aRfTmQxbOIO1XahLXMnLfP7lXiDkBXqy8V8hNR5blyLTePEmSiPqxUBVKpSjC9UC9KPZMfP4z9e8bIPknVGpByUbjuvfJ60Ja0WpfespXTyG7aZ2Bexga65WwUn5329EEWgqKCiiLxoIQCesV0iw9MXBoygQijEWpyP9UiuPqDxB4DvGAz7Z+JTk6fl3BLc+WfzOvPH6Fm1B85eArcBcAEvhp/zkASXXY4ogCcnQprGqRmn7HCzGVLdh578STxXfNwJT5p2an9aHVPDMEpaKr1ZSpbBCKcsfO45WLPq6tQxqNUIJE2f39FwvniWQ5lQmUM3+2/xvbBzLaursjbyExXEFazgHjalU7TVI4O5jHGBOrmmCuAkIsGjhZrNiS6oUWK7/bbq9zfdq77gCaf2xcGeAieWDJpajlj3o+O49sdnmICzVUhV6gIByqf3YPgtfUe4G+BnevwEiP5VSERmw8Ce7J2CIryU8BeBbvFlvmtpDmJuPbYiu+ZfxlObFLjOwUmTXJhp8+DZJ59Fksxm6Mruz/CSYCLRUcPtBYNBl1gw9bBF2obrAbJJB2QucsxH4lJ0EidjE6i3xAVpyGIhF7joDaPzZUt1DauNHEPgFCrNaLwhvJXV6NaJACw8uEBKKwxk5nwqRAeTOUPGJaD68Qdaay8QEMZIEGpgDXUILgQAaiICPTOZguyjnAbiv3BxHwBpMLo0ytEEYCjM9kAg8A9brPiZLpCtO43ezKBtg8Nne0QmRzztquZD6AOieiKVx9+5bI2E9ki00HIId05nGNYI9DB4+vNPGwmZi7ppxz/9FtX4IVMU7NYgNWiWMb83T0g2Gp6knuOXaEA/JjRzvpC9d9U/1+vZbzCI8wKY1cTm2f6kKeI4zBdLATogM19rFlZlWQU2vc3dVTFe3HItwIw3Wfdlpll/IrqVSBFa4V4SvvVXI2hIp3pvpd2NNTA0/eMLAXxqJwoJ4wgU9iOCg3btFDU0zTAve96P3kLdTAgv/yKomqSO8KmQQM+ANeTM9E4Nc9bUkDVliO8i0oaU2j3wchyqBMFX3Z0N26ZNigb7gY5ESuKEGl2ACC7Zb9JHeooSOV5cY+P7z5tX57YB7XXleq69eVV9ZatGT0W3+gMh+kBHEHu0YoTwOVpyBDpkjq5TRJ7kO6Fg61PMdyCfn2MAVfJ4/xCQV3Y2pajqpeT6OYZyG3J8FRupD7Z4m5voV8Y5AM3dWYxggsANR+WkNTOYMX03LSBMqIbsrAK01LZfWeZFX731rtiE9ghnKlDQvxo5CuOrLeMB4q+zRiyq68vQIUnEMsfaCqJwqLtr6mSKNTqw356eGVFmIIuTI2j/15EKaq7W8LjODiXKBoE3Rgx1B+20fWodGPi5gCpbLxnf6IVUOHLslEXUZuosgTQR5sUxz0rq1ghKi+mK75yMHBy5XUgbOdFWwODu7E1tMsWS+AvSlLFflhKqvdiKzdrC2yeVjMSDZVtCnJaFMMNAUmW1R25QsZvQ86ZMwSMOqBoDhNUlpWn+yuO+cSebZI7sgfMooK2kQoHsPBnu9+kp+InVLZhvokSJhsO3LxbVAYCDy280+DGEXxU2FRsVkAdfTdGd/p6359qDRVHoULnfjhstutlv5AtvOVlGKRtZoGsnNw9x2Qe7kaOGGwISY+FJoDm4IkFh7H2i4wmagh5Q5uZSRLQFAn6RvSv8M3zJo2/Tvyx+//EbMycRR+YdjEsDZ3Vl0TQD5Q8WSvIGHzST5S0x9FVTICO56I9dROMLf7SyLe4SFzUWxknxlUoCNhoWjlhtJMofJGCbQ9Fbkip5GoIIFTDYQwR44qdkXt/UQjzwQ5Vd481nzxe1LVIafS5QiUVDIDlDnjQ+jrklrpSyRRsADc+guoM//iLSxUtL4gc8Sv0YL0EX6UXohdCOwaVKTiOOQTorlIqpU/fv939aiUmYu2xjq5p3RGNIiIj+JAq0P9IX6ymM5TTPUkr1cOacW614u5qU1EUxmhZstb5GdHG/b7YxxEirDKR+CBGhgoY0iCvaJwF7RfO+RCRAOa55MFMMjvEpsa3J/SkhRZH/gSqmvAZsFKBj+RikL2R6nW1RuHnMnUVZPW4Pos3RUaf4REnHyhLCEqhAa5bNg44craYDUJU5vg1zfA6ShCqCHiY7XgC2ZwcHCJXRdE/zKmdM//GmAY+eHUOTjQtvr/xqdpANEJjFLaKYYiHYsS0X8dm3f6DyouGt1es0NOr3ttKKXR2HcHFhV7CKaQMQ3qZFeogGw1zoqSAqw/+cuIwuadESIvbAoxxrl7doYP20ZSlvGj0KhSAQC8ebvC3NR1SqwcryQDQr5hu3CF9RmYK58paEqN6LXPBc1iC4SOLKhAfSLznRrZnQJ99XZXmH7A9W70x5udclgrFVjc7embym19S4v4XUwHF3H07eCSa1PiSRkRmN99M8hs0SdbKJ5h+J0IHyq1htQJS0I4CxTO+Oc4js/GDzfV2/19/ZcdTyYsbO59+488oCZI2XIl6sr6Rri3SaVaUDgqiy7tCEK3olYHu+P+iEbLGjEOVdpKj4Ew5wBlx8cUvElLA4VqegolpluF02z2/guZXgalqyQAAA=='},
  @{Path='scripts/bulk203-buyers.test.mjs';Sha='42C86DBF442C90D3E9C84BAB874D1DD22E1121128EE3BEAF38F2A9AAE3519DB1';Data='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'},
  @{Path='scripts/check-bulk203-buyers-http.mjs';Sha='60FDCC2E4E4006008D508B79E4580FC897A10F87C2B56709659D75E503F2D4F0';Data='H4sIAAAAAAAC/5VTTY/TSBC9+1cUUkTbgz/DDkiOTJSFgV2BdpEyiAMB0rErSe903FZ3OTORx/+dsqMc0IoDsg9td9Wreq/qJVdXsKhNfTqY1oGTW6QTuIO5wxwc1pUDU+sTbNUR4d3NrQMyoE0pNfyDDxT/50KoDZTG3Cl0MVwlXmlqR7CRDgu/saZE52Jpd8d4q+rKPxavjrEjacl9VrT3RRSNoSIIHh8vH3uiJk+SbPoyTvnJ8udpmoogdlqV6L8MZp7a+k+Sb2PcKlkl/jwfm9obR4+ctorT8c2CfFV10/C6XyXzSRITOvKHEkFAe2vu4cZaY33x78DxTEsb02xkeQd/3d5+BKm1ucdKcMkzr9ZqV3wRpWlrEqFwaI9oI6cqnDdyh0X2VKuDomLKl1ulCS1nh2KHFG3a0xBqWluqeheperh05OYto3xXVZFxYLlnaeajQG8kYTFNpy+iLIvS7ClP4+dfU/F15mkkaKRzRTrztszl3CbHNoYrgNmOLQedB2RP3fnWFvJeKgIedrn315NukCS22GjJ+rKekyQUIuiT4zSRjUrGzl0y6S6w/TrsmJiyWFIuDrJupRahU7ta6nyxMZaW4zkmdUDTkp9d8wSDcI+yYqS8E6Us9xhxO2SNFrmoTeTIWBR9z1oD8IDtsCfUuqIo/kizoBtYPns2GygYjbE2O3/9cbFcDnsJ/28xB85aB7MetcPukoXjwNdvF39/+GUePjTMC6sBIISdIZh0l2b6AbH3oJSDdBj8FvCkW5Ll2fs4jw/sC16Y+RyDEdPrvZ+Y/fnpw/tp+hyWi7c34y4O6YMEfXINA+3ZaDyeAtakpGYj8jY1DIGwMRW7MYS20UZWfMCDVJqtbOHeKjZBvD57aMB7UhTXwcWo+KDotal4j2feDxkLKI0bBAAA'},
  @{Path='scripts/compare-bulk203-buyers-readonly.mjs';Sha='452DA9F028B44774F0C80D7D0180668AE70A2050AC1EC7F3200164BE765A40BF';Data='H4sIAAAAAAAC/2VUbW/bNhD+7l/BAkYpJXqxXWQDLChG1hd0WLt0aYp9iLOFls4WEZpUyZNjTfF/31FWimSDDYu+Nz7P6blLT07YZY2x1Exoo9utaRxzKJAehdnWwkpnNDNatRkrhNYGBzsw0WAFGmUhEEpWi1YZUbpkxE7YV7A7sKy2pgDnwLFt45AJZUGULbMN3bYRUpNN6hJqoB+Nqu1LGiv/oXp/XLBSoOjL/W6wknrDJGETO3IayxxlMDSMPLaMCRC2TAM+GHvfY0hHch28GhAkwm52idSFakpwAY/jCrGOnVgDD8NuRJy0MwoSZTYB/+Xbp99mkzfMs8d2zkpYi0YhM+u1khoS9s0Be1aCzgo2omhzb5qn6XT2czKhz3R+NplMyK1hj/93viEnD7MnjLCXGEzCbHQYeTjUL7vJg3tow/z8BY81NS3Y5+f7hN6URfenxMrHnfKc2CwSp2QB3pAo0BusTqdU9FhywEllfBOO/3gY9fgGoz8TqtHa2OCYtBOqAWLPbo4Jffht6Pvbux4fX6V/9eyW6TINlCmEqozDR6K6TCb9dxrOl2U3i84Oy3QxThMEh0GfHYZYWfPA3ltLN/JLkhpTxtQrUdyzj9fXXxjJozZSo2OiKKAmtfEfhKxpqFR+wwvTaOQRd730YidLWNRiA/n0tZJbifmMnGupECzlR3wDGK+a1oeaxhYkLxoC73ToFg1V+VuW+ZQCi4p6vOg7/Y6Uns8ms5/i6TSeTF8TsJemGb/NRgqQbQUWVT553sW97+AR7pPiCD58z4VrdcFWwkF+3g3mXDwIiWwNVCa4G3fem1iolaA3S00epxHn4SHdzVJRy7Qn4tJxtz/cRR0RlBYKnPOt0I1QPHJyo4WaX6yMxa/9OUG5BQITTL1Ew6iiyaQS844XoqggJhxojeJzrk3s0Fjgh0OYWcDGamaT447IDtmIoW0H2DciWt0O0L9Ys5UEWigV3BDN4KidMPJnL6DwNsxIQiLP81XY9Q07Pc2eD+Ld54vrtx+ZZzUflhKtknEnDndhdgBFU/gi/N2vHz4M0YPOfSzrxU0t7LOo8f6mAMLuKRd64d29v7q6vBrSxx0ski0NHAlosQCf+XxK35qSdEXFjpP6A8DT4vCrdADsa/XcDunZURVQJn6h/Wd9rqASO2msUMPaSejO0b8c62IAnwUAAA=='}
)
$helper=Join-Path $root 'src/lib/localBulk168Buyers.ts'
$originalBytes=[IO.File]::ReadAllBytes($helper)
$inputCode=[Text.Encoding]::UTF8.GetString($originalBytes)
$lineEnding=if($inputCode.Contains("`r`n")){"`r`n"}else{"`n"}
$working=$inputCode.Replace("`r`n","`n").Replace("`r","`n")
$oldFound=0;$newFound=0
# Preflight all patches before any write. Do not overwrite unknown local edits.
foreach($p in $patches){
 $oldText=[Text.Encoding]::UTF8.GetString((B203-Decode $p.Old $p.OldSha))
 $newText=[Text.Encoding]::UTF8.GetString((B203-Decode $p.New $p.NewSha))
 if($working.Contains($oldText)){
  if($working.IndexOf($oldText) -ne $working.LastIndexOf($oldText)){throw 'Duplicate old source patch anchor; abort.'}
  $working=$working.Replace($oldText,$newText);$oldFound++
 }elseif($working.Contains($newText)){$newFound++}
 else{throw 'BULK203 source changed outside expected Buyers read blocks; refusing patch.'}
}
if($oldFound -gt 0 -and $newFound -gt 0){throw 'Partially patched Buyers helper; manual review required.'}
if(-not $working.Contains('export async function bulk168Write(') -or -not $working.Contains('BULK168_BUYER_WRITES_ENABLED')){
 throw 'Original isolated-QA write safety guard missing; abort.'
}
$prepared=New-Object System.Collections.ArrayList
foreach($p in $payloads){
 $dest=[IO.Path]::GetFullPath((Join-Path $root $p.Path))
 $bytes=B203-Decode $p.Data $p.Sha
 $exists=[IO.File]::Exists($dest)
 if($exists -and ((B203-Hash ([IO.File]::ReadAllBytes($dest))) -ne $p.Sha)){
  throw ('BULK203 refusing to overwrite existing script: '+$p.Path)
 }
 [void]$prepared.Add(@{Full=$dest;Data=$bytes;IsNew=(-not $exists)})
}
$created=New-Object System.Collections.ArrayList
$changed=$false
try{
 foreach($p in $prepared){
  if(-not $p.IsNew){continue}
  $dir=[IO.Path]::GetDirectoryName($p.Full)
  if(-not [IO.Directory]::Exists($dir)){[void][IO.Directory]::CreateDirectory($dir)}
  [IO.File]::WriteAllBytes($p.Full,$p.Data)
  [void]$created.Add($p.Full)
 }
 if($oldFound -gt 0){
  $revised=$working.Replace("`n",$lineEnding)
  [IO.File]::WriteAllBytes($helper,[Text.Encoding]::UTF8.GetBytes($revised))
  $changed=$true
 }
 & node --test scripts/bulk203-buyers.test.mjs
 if($LASTEXITCODE -ne 0){throw 'BULK203 contract tests failed'}
 & node scripts/bulk203-master-cutover-audit.mjs
 if($LASTEXITCODE -ne 0){throw 'BULK203 516-route audit failed'}
 Write-Host 'BULK203 SUCCESS: 5 Buyers GET handlers reviewed; 3 targeted read corrections; existing write routes unchanged.' -ForegroundColor Green
 Write-Host 'No DB writes, HTTP requests, npm ci, git worktree or SMTP sends.'
 Write-Host 'NEXT: npm run build; node scripts/check-bulk203-buyers-http.mjs (if local dev server running).'
 Write-Host 'Review: migration/reports/bulk203-master-cutover-audit.md for exact BULK204+ route batches.'
}
catch{
 if($changed){[IO.File]::WriteAllBytes($helper,$originalBytes)}
 foreach($path in $created){if([IO.File]::Exists($path)){[IO.File]::Delete($path)}}
 throw
}
