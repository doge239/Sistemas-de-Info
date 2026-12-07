$ErrorActionPreference = 'Stop'
$imageDirectory = Join-Path $PSScriptRoot '../public/images/products'
$manifestPath = Join-Path $PSScriptRoot 'product-image-sources.json'
$products = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json

foreach ($product in $products) {
    if ($product.sku -notmatch '^PFA[0-9]{3}$') {
        throw "SKU inválido en el manifiesto: $($product.sku)"
    }
    $original = Join-Path $imageDirectory "$($product.sku).jpg"
    Invoke-WebRequest -Uri $product.source -OutFile $original -UseBasicParsing
    Write-Output "Descargado $($product.sku)"
}
