param(
  [string]$Directory = 'dist',
  [Parameter(Mandatory = $true)][string]$SiteUrl
)
$ErrorActionPreference = 'Stop'
$base = [Uri]::new($SiteUrl.TrimEnd('/') + '/')
if ($base.Scheme -ne 'https' -or $base.UserInfo -or $base.Query -or $base.Fragment) {
  throw 'SiteUrl must be an absolute HTTPS site URL without credentials, query or fragment.'
}
$root = (Resolve-Path -LiteralPath $Directory).Path
$utf8 = [Text.UTF8Encoding]::new($false, $true)
function Read-Utf8([string]$Path) {
  $utf8.GetString([IO.File]::ReadAllBytes($Path)).TrimStart([char]0xFEFF)
}
$xmlFile = Join-Path $root 'sitemap.xml'
if ((Get-Item -LiteralPath $xmlFile).Length -gt 52428800) { throw 'Sitemap exceeds 50 MB.' }
$settings = [Xml.XmlReaderSettings]::new()
$settings.DtdProcessing = [Xml.DtdProcessing]::Prohibit
$settings.XmlResolver = $null
$reader = [Xml.XmlReader]::Create([IO.StringReader]::new((Read-Utf8 $xmlFile)), $settings)
$document = [Xml.XmlDocument]::new()
try { $document.Load($reader) } finally { $reader.Dispose() }
if ($document.DocumentElement.LocalName -cne 'urlset' -or
    $document.DocumentElement.NamespaceURI -cne 'http://www.sitemaps.org/schemas/sitemap/0.9') {
  throw 'Sitemap must use urlset with the standard sitemap namespace.'
}
$ns = [Xml.XmlNamespaceManager]::new($document.NameTable)
$ns.AddNamespace('s', 'http://www.sitemaps.org/schemas/sitemap/0.9')
$entries = @($document.SelectNodes('/s:urlset/s:url', $ns))
if ($entries.Count -lt 1 -or $entries.Count -gt 50000) { throw 'Sitemap must contain 1–50,000 URL entries.' }
$urls = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
foreach ($entry in $entries) {
  $locs = @($entry.SelectNodes('s:loc', $ns))
  if ($locs.Count -ne 1) { throw 'Every sitemap entry must contain exactly one loc.' }
  $url = [Uri]::new($locs[0].InnerText, [UriKind]::Absolute)
  if ($url.Scheme -ne 'https' -or $url.UserInfo -or $url.Query -or $url.Fragment -or
      -not $url.AbsoluteUri.StartsWith($base.AbsoluteUri, [StringComparison]::Ordinal)) {
    throw "Sitemap URL is outside the canonical HTTPS site: $url"
  }
  if (-not $urls.Add($url.AbsoluteUri)) { throw "Duplicate sitemap URL: $url" }
}
$pages = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
foreach ($file in Get-ChildItem -LiteralPath $root -Filter '*.html' -Recurse -File) {
  $html = Read-Utf8 $file.FullName
  $canonical = [regex]::Matches($html, '<link\b(?=[^>]*\brel\s*=\s*["'']canonical["''])(?=[^>]*\bhref\s*=\s*["'']([^"'']+)["''])[^>]*>', 'IgnoreCase')
  if ($canonical.Count -ne 1) { throw "Expected one canonical URL in $($file.FullName)." }
  $relative = [IO.Path]::GetRelativePath($root, $file.FullName).Replace('\', '/')
  if ($relative.EndsWith('index.html')) { $relative = $relative.Substring(0, $relative.Length - 10) }
  $expected = [Uri]::new($base, $relative).AbsoluteUri
  $declared = [Net.WebUtility]::HtmlDecode($canonical[0].Groups[1].Value)
  if ($declared -cne $expected) { throw "Canonical URL does not match its deployed page: $declared; expected $expected" }
  foreach ($meta in [regex]::Matches($html, '<meta\b[^>]*>', 'IgnoreCase')) {
    if ($meta.Value -match '\bname\s*=\s*["''](?:robots|googlebot)["'']' -and $meta.Value -match '\bnoindex\b') {
      throw "An advertised page is marked noindex: $expected"
    }
  }
  if (-not $pages.Add($expected)) { throw "Multiple pages declare the same canonical: $expected" }
}
if (-not $urls.SetEquals($pages)) { throw 'Sitemap URLs must exactly match the existing canonical HTML pages.' }
$textUrls = @((Read-Utf8 (Join-Path $root 'sitemap.txt')) -split '\r?\n' | Where-Object { $_.Trim() })
if ($textUrls.Count -ne $urls.Count -or -not $urls.SetEquals([string[]]$textUrls)) {
  throw 'The text sitemap must match the XML sitemap without duplicates.'
}
$robots = Read-Utf8 (Join-Path $root 'robots.txt')
$directives = [regex]::Matches($robots, '(?im)^Sitemap:\s*(\S+)\s*$')
if ($directives.Count -ne 1 -or $directives[0].Groups[1].Value -cne [Uri]::new($base, 'sitemap.xml').AbsoluteUri) {
  throw 'robots.txt must advertise the canonical sitemap URL.'
}
if ($robots -match '(?im)^Disallow:\s*/(?:\*|sitemap(?:\.xml|\.txt))?\s*$') {
  throw 'robots.txt contains a rule blocking the site or a sitemap.'
}
Write-Output "Validated sitemap XML, $($urls.Count) canonical pages, text sitemap and robots.txt."
