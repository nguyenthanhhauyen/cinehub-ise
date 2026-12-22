import cinehub.RecordedInputs
import static com.kms.katalon.core.checkpoint.CheckpointFactory.findCheckpoint
import static com.kms.katalon.core.testcase.TestCaseFactory.findTestCase
import static com.kms.katalon.core.testdata.TestDataFactory.findTestData
import static com.kms.katalon.core.testobject.ObjectRepository.findTestObject
import static com.kms.katalon.core.testobject.ObjectRepository.findWindowsObject
import com.kms.katalon.core.checkpoint.Checkpoint as Checkpoint
import com.kms.katalon.core.cucumber.keyword.CucumberBuiltinKeywords as CucumberKW
import com.kms.katalon.core.llm.keyword.LlmKeywords as LLM
import com.kms.katalon.core.mobile.keyword.MobileBuiltInKeywords as Mobile
import com.kms.katalon.core.model.FailureHandling as FailureHandling
import com.kms.katalon.core.testcase.TestCase as TestCase
import com.kms.katalon.core.testdata.TestData as TestData
import com.kms.katalon.core.testng.keyword.TestNGBuiltinKeywords as TestNGKW
import com.kms.katalon.core.testobject.TestObject as TestObject
import com.kms.katalon.core.webservice.keyword.WSBuiltInKeywords as WS
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI
import com.kms.katalon.core.windows.keyword.WindowsBuiltinKeywords as Windows
import internal.GlobalVariable as GlobalVariable
import org.openqa.selenium.Keys as Keys

try {

    WebUI.openBrowser(RecordedInputs.baseUrl())

    WebUI.maximizeWindow()

    WebUI.click(findTestObject('myObject/Page_CineHub_Test/LinkDangNhap'))

    WebUI.click(findTestObject('myObject/Page_CineHub_Test/InputMail'))

    WebUI.setText(findTestObject('myObject/Page_CineHub_Test/InputMail'), 'giabao.nguyen@anhsaofilm.vn')

    WebUI.click(findTestObject('myObject/Page_CineHub_Test/inputPassword'))

    WebUI.setMaskedText(findTestObject('myObject/Page_CineHub_Test/inputPassword'), RecordedInputs.required('CINEHUB_WRONG_PASSWORD_ENCRYPTED'))

    /** End intention */
    WebUI.click(findTestObject('myObject/Page_CineHub_Test/ODangNhap'))

    WebUI.delay(2)

    WebUI.waitForElementVisible(findTestObject('myObject/Page_CineHub_Test/verify_CineHub/Wrong_Notify/failMail_or_Pass'), 10)

    WebUI.verifyElementVisible(findTestObject('myObject/Page_CineHub_Test/verify_CineHub/Wrong_Notify/failMail_or_Pass'), FailureHandling.STOP_ON_FAILURE)

    WebUI.verifyElementText(findTestObject('myObject/Page_CineHub_Test/verify_CineHub/Wrong_Notify/failMail_or_Pass'), '(!) Email hoặc mật khẩu không đúng.')

    WebUI.delay(3)

    WebUI.takeScreenshot()

    WebUI.delay(3)


} finally {
    WebUI.closeBrowser()
}
