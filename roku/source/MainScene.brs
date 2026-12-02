
sub init()

    m.animalImage = m.top.findNode("animalImage")
    m.customSlideImage = m.top.findNode("customSlideImage")
    m.animalImageNext = m.top.findNode("animalImageNext")
    m.customSlideImageNext = m.top.findNode("customSlideImageNext")
    m.animalName = m.top.findNode("animalName")
    m.animalDetails = m.top.findNode("animalDetails")
    m.header = m.top.findNode("header")

    m.customSlideImage.observeField("loadStatus", "onCustomSlideImageLoaded")
    m.slideTimer = m.top.findNode("slideTimer")
    m.refreshTimer = m.top.findNode("refreshTimer")
    m.backgroundAudio = m.top.findNode("backgroundAudio")
    m.statusLabel = m.top.findNode("statusLabel")
    m.apiStatus = "Starting slideshow..."

    m.currentAnimalIndex = 0
    m.currentItemIndex = 0

    m.animals = []
    m.slides = []
    m.rotationItems = []

    ' Temporarily exclude custom slides that fail to load.
    ' These exclusions are cleared whenever fresh slide data arrives.
    m.failedSlideIds = {}

    ' Track the slide and URI currently being loaded.
    m.currentSlideRemoteFallbackAttempted = false
    m.currentSlideLoadKey = ""
    m.currentSlideLoadUri = ""

    m.slideTimer.observeField("fire", "onSlideTimer")
    m.refreshTimer.observeField("fire", "onRefreshTimer")

    m.apiTask = CreateObject("roSGNode", "ApiTask")

    m.apiTask.observeField("animals", "onAnimalsLoaded")
    m.apiTask.observeField("slides", "onSlidesLoaded")
    m.apiTask.observeField("status", "onApiStatusChanged")

    m.top.appendChild(m.apiTask)

    startBackgroundAudio()

    m.apiTask.control = "RUN"

    m.refreshTimer.control = "start"

end sub


' ============================================================
' API status updates
' ============================================================

sub onApiStatusChanged()

    if m.apiTask.status <> invalid
        m.apiStatus = m.apiTask.status
        updateStatusDisplay()
    end if

end sub


' ============================================================
' Display diagnostic information on TV
' ============================================================

sub updateStatusDisplay()

    if m.statusLabel = invalid
        return
    end if

    animalCount = 0
    slideCount = 0
    rotationCount = 0

    if m.animals <> invalid
        animalCount = m.animals.Count()
    end if

    if m.slides <> invalid
        slideCount = m.slides.Count()
    end if

    if m.rotationItems <> invalid
        rotationCount = m.rotationItems.Count()
    end if

    m.statusLabel.text = m.apiStatus + " | Animals: " + animalCount.ToStr() + " | Slides: " + slideCount.ToStr() + " | Rotation: " + rotationCount.ToStr()

end sub


' ============================================================
' Animals loaded
' ============================================================

sub onAnimalsLoaded()

    newAnimals = m.apiTask.animals

    if newAnimals = invalid
        return
    end if

    m.animals = newAnimals

    print "Shelterluv animals loaded: "; m.animals.Count()

    rebuildRotation()

end sub


' ============================================================
' Custom ShelterHelper slides loaded
' ============================================================

sub onSlidesLoaded()

    newSlides = m.apiTask.slides

    if newSlides = invalid
        return
    end if

    m.slides = newSlides

    ' Give every slide another chance after a fresh refresh.
    m.failedSlideIds = {}

    print "ShelterHelper slides loaded: "; m.slides.Count()
    print "Cleared temporary custom slide failure exclusions."

    rebuildRotation()

end sub


' ============================================================
' Get a stable identifier for a custom slide
' ============================================================

function getSlideKey(slide as Object) as String

    if slide = invalid
        return ""
    end if

    if slide.id <> invalid

        if type(slide.id) = "String"
            return slide.id
        else
            return slide.id.ToStr()
        end if

    end if

    if slide.image_path <> invalid and slide.image_path <> ""
        return slide.image_path
    end if

    if slide.image_url <> invalid and slide.image_url <> ""
        return slide.image_url
    end if

    return ""

end function


' ============================================================
' Build one continuous rotation of animals and custom slides
' ============================================================

sub rebuildRotation()

    currentItem = invalid

    if m.rotationItems.Count() > 0
        if m.currentItemIndex >= 0 and m.currentItemIndex < m.rotationItems.Count()
            currentItem = m.rotationItems[m.currentItemIndex]
        end if
    end if

    newRotation = []

    ' Collect valid custom slides
    validSlides = []

    if m.slides <> invalid

        for each slide in m.slides

            if slide <> invalid and slide.image_url <> invalid and slide.image_url <> ""

                slideKey = getSlideKey(slide)

                ' Skip slides that failed both cached and remote loading.
                if slideKey = "" or not m.failedSlideIds.DoesExist(slideKey)
                    validSlides.Push(slide)
                else
                    print "Temporarily skipping failed custom slide: "; slide.title
                end if

            end if

        end for

    end if

    ' Count available animals
    animalCount = 0

    if m.animals <> invalid
        animalCount = m.animals.Count()
    end if

    slideCount = validSlides.Count()
    slidesAdded = 0

    ' Distribute custom slides throughout the animal rotation
    if animalCount > 0

        for animalIndex = 0 to animalCount - 1

            ' Add the animal
            item = {
                kind: "animal"
                data: m.animals[animalIndex]
            }

            newRotation.Push(item)

            ' Add custom slides at evenly spaced intervals
            while slidesAdded < slideCount and (animalIndex + 1) * slideCount >= (slidesAdded + 1) * animalCount

                slideItem = {
                    kind: "slide"
                    data: validSlides[slidesAdded]
                }

                newRotation.Push(slideItem)

                slidesAdded = slidesAdded + 1

            end while

        end for

    else

        ' If there are no animals, add custom slides only
        for each slide in validSlides

            item = {
                kind: "slide"
                data: slide
            }

            newRotation.Push(item)

        end for

    end if

    m.rotationItems = newRotation

    print "Total slideshow items: "; m.rotationItems.Count()

    if m.rotationItems.Count() = 0

        m.currentItemIndex = 0

        m.slideTimer.control = "stop"

        m.animalName.text = "No animals or slides available"
        m.animalDetails.text = ""
        m.animalImage.uri = ""

        return

    end if

    ' Try to preserve the item currently being displayed
    newIndex = findRotationItem(m.rotationItems, currentItem)

    if newIndex >= 0
        m.currentItemIndex = newIndex
    else
        m.currentItemIndex = 0
    end if

    showCurrentItem()
    updateStatusDisplay()

end sub


' ============================================================
' Find the previously displayed item in a refreshed rotation
' ============================================================

function findRotationItem(items as Object, previousItem as Object) as Integer

    if items = invalid or previousItem = invalid
        return -1
    end if

    previousData = previousItem.data

    if previousData = invalid
        return -1
    end if

    for i = 0 to items.Count() - 1

        candidate = items[i]

        if candidate.kind = previousItem.kind

            candidateData = candidate.data

            if candidateData <> invalid

                if previousItem.kind = "slide"

                    if previousData.id <> invalid and candidateData.id <> invalid
                        if previousData.id = candidateData.id
                            return i
                        end if
                    end if

                else if previousItem.kind = "animal"

                    if previousData.id <> invalid and candidateData.id <> invalid
                        if previousData.id = candidateData.id
                            return i
                        end if
                    end if

                    if previousData.animal_id <> invalid and candidateData.animal_id <> invalid
                        if previousData.animal_id = candidateData.animal_id
                            return i
                        end if
                    end if

                    if previousData.name <> invalid and candidateData.name <> invalid

                        if previousData.name = candidateData.name

                            if previousData.birthday <> invalid and candidateData.birthday <> invalid

                                if previousData.birthday = candidateData.birthday
                                    return i
                                end if

                            else
                                return i
                            end if

                        end if

                    end if

                end if

            end if

        end if

    end for

    return -1

end function


' ============================================================
' Display whichever item is currently selected
' ============================================================

sub showCurrentItem()

    if m.rotationItems = invalid or m.rotationItems.Count() = 0
        return
    end if

    item = m.rotationItems[m.currentItemIndex]

    if item = invalid
        return
    end if

    if item.kind = "animal"

        ' Restore normal animal display
        m.customSlideImage.visible = false
        m.animalImage.visible = true

        m.header.visible = true
        m.animalName.visible = true
        m.animalDetails.visible = true

        ' Invalidate previous custom-slide load tracking.
        m.currentSlideLoadKey = ""
        m.currentSlideLoadUri = ""
        m.currentSlideRemoteFallbackAttempted = false

        animal = item.data

        m.currentAnimalIndex = findAnimalInList(m.animals, animal)

        if m.currentAnimalIndex >= 0
            showCurrentAnimal()
        end if

    else if item.kind = "slide"

        ' Hide animal display elements
        m.animalImage.visible = false
        m.header.visible = false
        m.animalName.visible = false
        m.animalDetails.visible = false

        slide = item.data

        print "Displaying custom slide: "; slide.title

        m.customSlideImage.visible = true

        ' Track the exact slide being loaded.
        m.currentSlideLoadKey = getSlideKey(slide)
        m.currentSlideRemoteFallbackAttempted = false

        if slide.local_image_url <> invalid and slide.local_image_url <> ""

            m.currentSlideLoadUri = slide.local_image_url
            m.customSlideImage.uri = m.currentSlideLoadUri

            print "Loading custom slide from: "; m.currentSlideLoadUri

        else

            m.currentSlideLoadUri = slide.image_url
            m.customSlideImage.uri = m.currentSlideLoadUri

            ' No cached image is available, so the remote URL
            ' is already being used as the first attempt.
            m.currentSlideRemoteFallbackAttempted = true

            print "Loading custom slide remotely: "; m.currentSlideLoadUri

        end if

    end if

    startSlideTimer()
    preloadNextItem()

end sub


' ============================================================
' Preload the next item's image in the hidden Poster nodes
' ============================================================

sub preloadNextItem()

    if m.rotationItems = invalid or m.rotationItems.Count() <= 1
        return
    end if

    nextIndex = m.currentItemIndex + 1

    if nextIndex >= m.rotationItems.Count()
        nextIndex = 0
    end if

    nextItem = m.rotationItems[nextIndex]

    if nextItem = invalid
        return
    end if

    ' Keep both staging posters hidden
    m.animalImageNext.visible = false
    m.customSlideImageNext.visible = false

    if nextItem.kind = "animal"

        ' Clear the other staging poster
        m.customSlideImageNext.uri = ""

        nextAnimal = nextItem.data
        nextImageUrl = getCoverPhoto(nextAnimal)

        m.animalImageNext.uri = nextImageUrl

        print "Preloading next animal image: "; nextImageUrl

    else if nextItem.kind = "slide"

        ' Clear the other staging poster
        m.animalImageNext.uri = ""

        nextSlide = nextItem.data

        if nextSlide.local_image_url <> invalid and nextSlide.local_image_url <> ""
            m.customSlideImageNext.uri = nextSlide.local_image_url
        else
            m.customSlideImageNext.uri = nextSlide.image_url
        end if

        print "Preloading next custom slide: "; nextSlide.title

    end if

end sub


' ============================================================
' Custom slide image loaded / failed
' ============================================================

sub onCustomSlideImageLoaded()

    loadStatus = m.customSlideImage.loadStatus

    if loadStatus <> "ready" and loadStatus <> "failed"
        return
    end if

    ' Confirm that the currently selected item is still a custom slide.
    if m.rotationItems = invalid or m.rotationItems.Count() = 0
        return
    end if

    if m.currentItemIndex < 0 or m.currentItemIndex >= m.rotationItems.Count()
        return
    end if

    currentItem = m.rotationItems[m.currentItemIndex]

    if currentItem = invalid or currentItem.kind <> "slide"
        return
    end if

    slide = currentItem.data

    if slide = invalid
        return
    end if

    ' Verify that this event belongs to the slide currently selected.
    currentSlideKey = getSlideKey(slide)

    if currentSlideKey <> m.currentSlideLoadKey
        print "Ignoring custom slide load event for a previous slide."
        return
    end if

    ' Verify that the Poster is still displaying the URI we expect.
    if m.customSlideImage.uri <> m.currentSlideLoadUri
        print "Ignoring custom slide load event for an outdated image URI."
        return
    end if

    ' ------------------------------------------------------------
    ' Image loaded successfully
    ' ------------------------------------------------------------

    if loadStatus = "ready"

        imageWidth = m.customSlideImage.bitmapWidth
        imageHeight = m.customSlideImage.bitmapHeight

        if imageWidth <= 0 or imageHeight <= 0
            return
        end if

        ' Get the actual scene dimensions
        screenWidth = m.top.currentDesignResolution.width
        screenHeight = m.top.currentDesignResolution.height

        ' Calculate the scale that fits the entire image
        scale = screenWidth / imageWidth

        if (screenHeight / imageHeight) < scale
            scale = screenHeight / imageHeight
        end if

        ' Calculate final image dimensions
        displayWidth = imageWidth * scale
        displayHeight = imageHeight * scale

        ' Center horizontally and vertically
        x = (screenWidth - displayWidth) / 2
        y = (screenHeight - displayHeight) / 2

        ' Position and size the Poster
        m.customSlideImage.loadDisplayMode = "noScale"
        m.customSlideImage.width = displayWidth
        m.customSlideImage.height = displayHeight
        m.customSlideImage.translation = [x, y]

        print "Custom slide loaded successfully."
        print "Centered custom slide: "; x; ", "; y
        print "Display size: "; displayWidth; " x "; displayHeight

        return

    end if

    ' ------------------------------------------------------------
    ' Image failed to load
    ' ------------------------------------------------------------

    print "ERROR: Custom slide image failed to load."

    ' First failure: try the original remote URL if we were using
    ' a local cached image.
    if m.currentSlideRemoteFallbackAttempted <> true

        if slide.image_url <> invalid and slide.image_url <> ""

            print "Cached custom slide failed. Retrying remote URL:"
            print slide.image_url

            m.currentSlideRemoteFallbackAttempted = true

            ' Update the expected URI before assigning the new one.
            m.currentSlideLoadUri = slide.image_url
            m.customSlideImage.uri = m.currentSlideLoadUri

            return

        end if

    end if

    ' Remote image also failed. Exclude this slide from the current
    ' rotation until the next fresh API refresh.
    slideKey = getSlideKey(slide)

    if slideKey <> ""

        m.failedSlideIds[slideKey] = true

        print "ERROR: Custom slide failed locally and remotely."
        print "Temporarily excluding slide: "; slide.title

    else

        print "ERROR: Failed custom slide has no usable identifier."

    end if

    ' Rebuild the rotation without the failed slide.
    rebuildRotation()

end sub


' ============================================================
' Refresh Shelterluv animal data and ShelterHelper slides
' every 15 minutes
' ============================================================

sub onRefreshTimer()

    print "Refreshing animals and custom slides..."

    if m.apiTask = invalid
        return
    end if

    m.apiTask.control = "STOP"
    m.apiTask.control = "RUN"

end sub


' ============================================================
' Find the currently displayed animal in the refreshed list
' ============================================================

function findAnimalInList(animals as Object, currentAnimal as Object) as Integer

    if animals = invalid or currentAnimal = invalid
        return -1
    end if

    ' First try stable animal identifiers
    for i = 0 to animals.Count() - 1

        candidate = animals[i]

        if candidate <> invalid

            if currentAnimal.id <> invalid and candidate.id <> invalid
                if currentAnimal.id = candidate.id
                    return i
                end if
            end if

            if currentAnimal.animal_id <> invalid and candidate.animal_id <> invalid
                if currentAnimal.animal_id = candidate.animal_id
                    return i
                end if
            end if

        end if

    end for

    ' Fall back to name and birthday if no ID matched
    if currentAnimal.name <> invalid

        for i = 0 to animals.Count() - 1

            candidate = animals[i]

            if candidate <> invalid and candidate.name <> invalid

                if candidate.name = currentAnimal.name

                    if currentAnimal.birthday <> invalid and candidate.birthday <> invalid
                        if currentAnimal.birthday = candidate.birthday
                            return i
                        end if
                    else
                        return i
                    end if

                end if

            end if

        end for

    end if

    return -1

end function


' ============================================================
' Start timer using the current item's duration
' ============================================================

sub startSlideTimer()

    if m.slideTimer = invalid
        return
    end if

    duration = 15

    if m.rotationItems <> invalid and m.rotationItems.Count() > 0

        item = m.rotationItems[m.currentItemIndex]

        if item <> invalid and item.kind = "slide"

            slide = item.data

            if slide <> invalid and slide.duration_seconds <> invalid

                duration = slide.duration_seconds

                if type(duration) = "String"
                    duration = Val(duration)
                end if

                if duration < 1 or duration > 300
                    duration = 15
                end if

            end if

        end if

    end if

    m.slideTimer.control = "stop"
    m.slideTimer.duration = duration
    m.slideTimer.control = "start"

    print "Next slide in "; duration; " seconds"

end sub


' ============================================================
' Timer fired - advance to the next animal or custom slide
' ============================================================

sub onSlideTimer()

    if m.rotationItems = invalid
        return
    end if

    itemCount = m.rotationItems.Count()

    if itemCount = 0
        return
    end if

    m.currentItemIndex = m.currentItemIndex + 1

    if m.currentItemIndex >= itemCount
        m.currentItemIndex = 0
    end if

    showCurrentItem()

end sub


' ============================================================
' Start background audio
' ============================================================

sub startBackgroundAudio()

    if m.backgroundAudio = invalid
        return
    end if

    audioContent = CreateObject("roSGNode", "ContentNode")

    audioContent.url = "pkg:/assets/background.mp3"

    m.backgroundAudio.content = audioContent
    m.backgroundAudio.loop = true
    m.backgroundAudio.mute = false
    m.backgroundAudio.control = "play"

end sub


' ============================================================
' Display current animal
' ============================================================

sub showCurrentAnimal()

    if m.animals = invalid or m.animals.Count() = 0
        return
    end if

    animal = m.animals[m.currentAnimalIndex]

    if animal = invalid
        return
    end if


    ' ------------------------------------------------------------
    ' Name
    ' ------------------------------------------------------------

    if animal.name <> invalid
        m.animalName.text = animal.name
    else
        m.animalName.text = ""
    end if


    ' ------------------------------------------------------------
    ' Details
    ' ------------------------------------------------------------

    details = ""


    ' ------------------------------------------------------------
    ' Breed
    ' ------------------------------------------------------------

    breedText = ""

    if animal.breed <> invalid and animal.breed <> ""
        breedText = animal.breed
    end if

    if animal.secondary_breed <> invalid and animal.secondary_breed <> ""

        if breedText <> ""
            breedText = breedText + " / " + animal.secondary_breed
        else
            breedText = animal.secondary_breed
        end if

    end if

    if breedText <> ""
        details = breedText
    end if


    ' ------------------------------------------------------------
    ' Sex + Age
    ' ------------------------------------------------------------

    sexAgeText = ""

    if animal.sex <> invalid and animal.sex <> ""
        sexAgeText = animal.sex
    end if

    ageText = getAnimalAge(animal)

    if ageText <> ""

        if sexAgeText <> ""
            sexAgeText = sexAgeText + " • " + ageText
        else
            sexAgeText = ageText
        end if

    end if

    if sexAgeText <> ""

        if details <> ""
            details = details + chr(10)
        end if

        details = details + sexAgeText

    end if


    ' ------------------------------------------------------------
    ' Colors
    ' ------------------------------------------------------------

    colorText = ""

    if animal.primary_color <> invalid and animal.primary_color <> ""
        colorText = animal.primary_color
    end if

    if animal.secondary_color <> invalid and animal.secondary_color <> ""

        if colorText <> ""
            colorText = colorText + " & " + animal.secondary_color
        else
            colorText = animal.secondary_color
        end if

    end if

    if colorText <> ""

        if details <> ""
            details = details + chr(10)
        end if

        details = details + colorText

    end if


    ' ------------------------------------------------------------
    ' Personality / attributes
    ' ------------------------------------------------------------

    if animal.attributes <> invalid and animal.attributes.Count() > 0

        details = details + chr(10) + chr(10)
        details = details + "About " + animal.name + ":" + chr(10)

        attributeCount = 0

        for each attribute in animal.attributes

            if attribute <> invalid and attribute <> ""

                if attributeCount > 0
                    details = details + " • "
                end if

                details = details + attribute

                attributeCount = attributeCount + 1

                ' Limit attributes shown on screen
                if attributeCount >= 5
                    exit for
                end if

            end if

        end for

    end if


    ' ------------------------------------------------------------
    ' Location
    ' ------------------------------------------------------------

    if animal.location <> invalid and animal.location <> ""

        details = details + chr(10) + chr(10)
        details = details + animal.location

    end if


    m.animalDetails.text = details


    ' ------------------------------------------------------------
    ' Find cover photo
    ' ------------------------------------------------------------

    imageUrl = getCoverPhoto(animal)

    if imageUrl <> ""
        m.animalImage.uri = imageUrl
    else
        m.animalImage.uri = ""
    end if

end sub


' ============================================================
' Calculate animal age
' ============================================================

function getAnimalAge(animal as Object) as String

    if animal = invalid
        return ""
    end if

    if animal.birthday = invalid or animal.birthday = ""
        return ""
    end if

    birthdaySeconds = Val(animal.birthday)

    if birthdaySeconds <= 0
        return ""
    end if

    birthdayDate = CreateObject("roDateTime")
    birthdayDate.FromSeconds(birthdaySeconds)

    nowDate = CreateObject("roDateTime")
    nowDate.Mark()

    birthdayYear = birthdayDate.GetYear()
    birthdayMonth = birthdayDate.GetMonth()
    birthdayDay = birthdayDate.GetDayOfMonth()

    currentYear = nowDate.GetYear()
    currentMonth = nowDate.GetMonth()
    currentDay = nowDate.GetDayOfMonth()

    years = currentYear - birthdayYear

    if currentMonth < birthdayMonth

        years = years - 1

    else if currentMonth = birthdayMonth

        if currentDay < birthdayDay
            years = years - 1
        end if

    end if


    ' ------------------------------------------------------------
    ' One year or older
    ' ------------------------------------------------------------

    if years >= 1

        if years = 1
            return "1 year old"
        else
            return years.ToStr() + " years old"
        end if

    end if


    ' ------------------------------------------------------------
    ' Less than one year old
    ' ------------------------------------------------------------

    months = (currentYear - birthdayYear) * 12
    months = months + currentMonth - birthdayMonth

    if currentDay < birthdayDay
        months = months - 1
    end if

    if months < 1
        return "Less than 1 month old"

    else if months = 1
        return "1 month old"

    else
        return months.ToStr() + " months old"
    end if

end function


' ============================================================
' Find cover photo
' Handles both:
'   photos: [...]
' and
'   photos: { "1": {...}, "2": {...} }
' ============================================================

function getCoverPhoto(animal as Object) as String

    if animal = invalid
        return ""
    end if

    if animal.photos = invalid
        return ""
    end if

    photos = animal.photos


    ' ============================================================
    ' Photos returned as an array
    ' ============================================================

    if type(photos) = "roArray"

        ' Look for designated cover photo
        for each photo in photos

            if photo <> invalid

                if photo.isCover = true

                    if photo.url <> invalid and photo.url <> ""
                        return photo.url
                    end if

                end if

            end if

        end for


        ' Fall back to first available photo
        for each photo in photos

            if photo <> invalid

                if photo.url <> invalid and photo.url <> ""
                    return photo.url
                end if

            end if

        end for


    ' ============================================================
    ' Photos returned as associative array/object
    ' ============================================================

    else

        ' Look for designated cover photo
        for each key in photos

            photo = photos[key]

            if photo <> invalid

                if photo.isCover = true

                    if photo.url <> invalid and photo.url <> ""
                        return photo.url
                    end if

                end if

            end if

        end for


        ' Fall back to first available photo
        for each key in photos

            photo = photos[key]

            if photo <> invalid

                if photo.url <> invalid and photo.url <> ""
                    return photo.url
                end if

            end if

        end for

    end if

    return ""

end function
