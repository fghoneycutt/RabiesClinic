function GetAvailableAnimals() as Object
    url = "https://new.shelterluv.com/api/v3/available-animals/8769?saved_query=17107&embedded=1&iframeId=shelterluv_wrap_1785935365&columns=1"

    transfer = CreateObject("roUrlTransfer")
    transfer.SetUrl(url)
    transfer.SetCertificatesFile("common:/certs/ca-bundle.crt")
    transfer.InitClientCertificates()

    response = transfer.GetToString()

    if response = invalid or response = ""
        print "ERROR: No response from Shelterluv"
        return invalid
    end if

    print "Received response from Shelterluv"

    data = ParseJson(response)

    if data = invalid
        print "ERROR: Could not parse Shelterluv JSON"
        return invalid
    end if

    if data.animals = invalid
        print "ERROR: Response does not contain animals"
        return invalid
    end if

    print "Animals received: " + data.animals.Count().ToStr()

    return data.animals
end function